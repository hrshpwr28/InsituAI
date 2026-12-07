import re
import numpy as np
import faiss
from typing import List, Dict, Any
from rank_bm25 import BM25Okapi
from ai.services.embedder import Embedder
from ai.services.vector_store import VectorStore


def stem_token(word: str) -> str:
	"""Lightweight English stemmer to normalize plurals and common suffixes."""
	w = re.sub(r'[^a-zA-Z0-9]', '', word.lower())
	if len(w) > 3 and w.endswith('ies'):
		return w[:-3] + 'y'
	if len(w) > 3 and w.endswith('es') and not w.endswith('ses'):
		return w[:-2]
	if len(w) > 3 and w.endswith('s') and not w.endswith('ss'):
		return w[:-1]
	return w


def tokenize_and_stem(text: str) -> List[str]:
	"""Extract alphanumeric tokens and stem them (e.g. 'undertakings' -> 'undertaking')."""
	tokens = re.findall(r'[a-zA-Z0-9]+', text.lower())
	return [stem_token(t) for t in tokens if t]


class Retriever:
	def __init__(self, embedder: Embedder, vector_store: VectorStore):
		self.embedder = embedder
		self.vector_store = vector_store

	async def retrieve(self, query: str, document_ids: List[str], top_k: int = 5, similarity_threshold: float = 0.0) -> List[Dict[str, Any]]:
		if not document_ids:
			return []

		# Get query vector embedding
		query_vector = await self.embedder.get_embedding(query)
		query_np = np.array([query_vector], dtype=np.float32)
		faiss.normalize_L2(query_np)

		all_candidate_chunks = []

		# Load and query index for each selected document
		for doc_id in document_ids:
			index, chunks = self.vector_store.load_index(doc_id)
			if not index or not chunks:
				continue

			# Search a broader pool of candidates from FAISS so keyword matches are not prematurely dropped
			candidate_k = min(max(top_k * 4, 20), len(chunks))
			if candidate_k == 0:
				continue

			scores, indices = index.search(query_np, candidate_k)

			doc_candidates = []
			for score, idx in zip(scores[0], indices[0]):
				if idx < 0 or idx >= len(chunks):
					continue
				chunk = chunks[idx]
				doc_candidates.append({
					"text": chunk["text"],
					"page": chunk["page"],
					"document_id": doc_id,
					"score": float(score)  # Cosine similarity score from FAISS
				})

			if not doc_candidates:
				continue

			# Evaluate BM25 with stemmed tokens across candidates
			corpus = [tokenize_and_stem(c["text"]) for c in doc_candidates]
			bm25 = BM25Okapi(corpus)

			tokenized_query = tokenize_and_stem(query)
			bm25_scores = bm25.get_scores(tokenized_query)
			max_bm25 = max(bm25_scores) if len(bm25_scores) > 0 else 0

			# Identify key query stems (ignoring general conversational stopwords)
			stopwords = {"do", "we", "have", "any", "the", "a", "an", "is", "are", "in", "of", "to", "what", "which", "for", "by", "document", "documents", "file", "files"}
			meaningful_stems = [st for st in tokenized_query if len(st) >= 3 and st not in stopwords]

			for i, chunk in enumerate(doc_candidates):
				norm_bm25 = (bm25_scores[i] / max_bm25) if max_bm25 > 0 else 0.0
				
				# Direct match check: does any meaningful stem appear in this chunk?
				chunk_tokens_set = set(corpus[i])
				chunk_text_lower = chunk["text"].lower()
				direct_match_count = sum(1 for st in meaningful_stems if (st in chunk_tokens_set or st in chunk_text_lower))
				keyword_boost = 0.3 if direct_match_count > 0 else 0.0

				# Hybrid combined score (50% semantic embedding, 35% BM25, 15% keyword boost)
				chunk["combined_score"] = 0.5 * chunk["score"] + 0.35 * norm_bm25 + keyword_boost

				effective_threshold = max(similarity_threshold - 0.15, 0.15) if similarity_threshold > 0 else 0.0
				if chunk["combined_score"] >= effective_threshold or norm_bm25 > 0.2 or direct_match_count > 0:
					all_candidate_chunks.append(chunk)

		# Fallback to empty if no chunks retrieved
		if not all_candidate_chunks:
			return []

		# Sort candidates by combined score
		all_candidate_chunks.sort(key=lambda x: x["combined_score"], reverse=True)
		return all_candidate_chunks[:top_k]
