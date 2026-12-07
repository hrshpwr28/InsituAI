import styles from './ui.module.css'

export default function Button({ children, variant = 'primary', className = '', type = 'button', ...props }) {
  return <button type={type} className={`${styles.button} ${styles[variant]} ${className}`} {...props}>{children}</button>
}
