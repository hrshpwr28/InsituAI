import json
import httpx
from typing import List, Dict, Any, Optional
from ai.config import OLLAMA_URL, LLM_MODEL, VECTOR_DIR
from ai.services.tools import list_documents


class EntityExtractor:
	def __init__(self):
		self.client = httpx.AsyncClient(base_url=OLLAMA_URL, timeout=120.0)
		self.model = LLM_MODEL

	async def close(self):
		await self.client.aclose()

	async def suggest_schema(
		self,
		document_ids: List[str],
		model: Optional[str] = None
	) -> Dict[str, Any]:
		target_model = model if model and model.strip() else self.model
		if not document_ids:
			return {"document_type": "Unknown", "suggested_fields": []}

		sample_text = ""
		for doc_id in document_ids[:2]:
			json_file = VECTOR_DIR / f"{doc_id}.json"
			if json_file.exists():
				try:
					with open(json_file, "r", encoding="utf-8") as f:
						chunks = json.load(f)
					if chunks:
						sample_text += "\n\n" + "\n".join([c.get("text", "") for c in chunks[:5]])[:2500]
				except Exception:
					pass
			if len(sample_text) > 3000:
				break

		if not sample_text.strip():
			return {"document_type": "Generic Document", "suggested_fields": ["Title", "Date", "Status"]}

		prompt = (
			"You are an expert document classifier and schema designer. Analyze this sample document text and determine:\n"
			"1. The specific type of document (e.g. 'Anti-Ragging Undertaking', 'Fee Receipt', 'Exam Marksheet', 'Legal Contract', 'Invoice').\n"
			"2. The 5 to 7 most essential columns/fields to extract into a clean spreadsheet.\n"
			"Rules:\n"
			"Return ONLY a valid JSON object with exactly two keys: 'document_type' (string) and 'suggested_fields' (array of strings).\n\n"
			f"Sample Document Text:\n{sample_text[:3000]}"
		)

		try:
			resp = await self.client.post("/api/chat", json={
				"model": target_model,
				"messages": [{"role": "user", "content": prompt}],
				"format": "json",
				"stream": False,
				"keep_alive": "30m",
				"options": {"temperature": 0.1}
			})
			resp.raise_for_status()
			data = resp.json()
			content = data.get("message", {}).get("content", "{}")
			parsed = json.loads(content)
			return {
				"document_type": parsed.get("document_type", "Detected Document"),
				"suggested_fields": parsed.get("suggested_fields", [])
			}
		except Exception:
			return {
				"document_type": "Document Batch",
				"suggested_fields": ["Document Title", "Primary Person", "Organization", "Reference ID", "Date", "Status"]
			}

	async def extract_from_documents(
		self,
		document_ids: List[str],
		fields: Optional[List[str]] = None,
		model: Optional[str] = None
	) -> Dict[str, Any]:
		target_model = model if model and model.strip() else self.model
		doc_metadata_map = {d["id"]: d.get("originalFilename", d["id"]) for d in list_documents() if "id" in d}

		extracted_rows = []
		all_discovered_keys = []

		for doc_id in document_ids:
			json_file = VECTOR_DIR / f"{doc_id}.json"
			if not json_file.exists():
				continue

			try:
				with open(json_file, "r", encoding="utf-8") as f:
					chunks = json.load(f)
			except Exception:
				continue

			if not chunks:
				continue

			# Combine text from chunks (up to ~3500 chars to cover crucial form fields)
			doc_text = "\n\n".join([c.get("text", "") for c in chunks[:8]])[:3500]
			filename = doc_metadata_map.get(doc_id, f"Document-{doc_id[:8]}")

			if fields and len(fields) > 0:
				fields_str = ", ".join([f'"{f}"' for f in fields])
				system_prompt = (
					"You are a precise data extraction specialist. Extract structured values from the provided document text.\n"
					f"Required fields to extract: {fields_str}.\n"
					"Rules:\n"
					"1. Output ONLY a valid JSON object matching the exact field names as keys.\n"
					"2. If a field cannot be found in the text, use 'N/A' as its value.\n"
					"3. Keep values concise, accurate, and faithful to the text."
				)
			else:
				system_prompt = (
					"You are a precise data extraction specialist. Analyze this document and extract its 4 to 6 most important key metadata entities "
					"(e.g., Document Title/Type, Primary Person/Deponent, Organization/University, Reference/ID Number, Date, Status).\n"
					"Rules:\n"
					"1. Output ONLY a valid JSON object of key-value pairs representing these entities.\n"
					"2. Keep values concise and accurate."
				)

			messages = [
				{"role": "system", "content": system_prompt},
				{"role": "user", "content": f"Document Text:\n{doc_text}\n\nExtract the requested fields as JSON:"}
			]

			row_data = {"Document": filename}
			try:
				resp = await self.client.post("/api/chat", json={
					"model": target_model,
					"messages": messages,
					"format": "json",
					"stream": False,
					"keep_alive": "30m",
					"options": {"temperature": 0.1}
				})
				resp.raise_for_status()
				result_payload = resp.json()
				content = result_payload.get("message", {}).get("content", "{}")
				parsed = json.loads(content)
				if isinstance(parsed, dict):
					for k, v in parsed.items():
						val_str = str(v) if v is not None else "N/A"
						row_data[k] = val_str
						if k not in all_discovered_keys and k != "Document":
							all_discovered_keys.append(k)
			except Exception as ex:
				row_data["Error"] = f"Extraction failed: {str(ex)}"
				if "Error" not in all_discovered_keys:
					all_discovered_keys.append("Error")

			extracted_rows.append(row_data)

		# Build canonical columns list starting with 'Document'
		columns = ["Document"]
		if fields and len(fields) > 0:
			for f in fields:
				if f not in columns:
					columns.append(f)
			# Append any extra fields discovered
			for k in all_discovered_keys:
				if k not in columns:
					columns.append(k)
		else:
			columns.extend(all_discovered_keys)

		return {
			"status": "success",
			"columns": columns,
			"rows": extracted_rows,
			"total_extracted": len(extracted_rows)
		}
