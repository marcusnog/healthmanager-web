import styles from "./institutional.module.css";

export function Brand({ href = "#inicio" }: { href?: string }) {
  return <a className={styles.brand} href={href} aria-label="HealthManager – início">
    <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
      <path fill="#5046e5" d="M13 1h10a5 5 0 0 1 5 5v2h2a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5h-2v2a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5v-2H6a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5h2V6a5 5 0 0 1 5-5z"/>
      <path stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" d="M7.5 18h6l2.5-5.7 4.2 10.6 2.5-4.9h5.8"/>
    </svg>
    <span>Health<span className={styles.brandAccent}>Manager</span></span>
  </a>;
}
