/**
 * Applies the stored (or system) colour scheme before first paint so the
 * dashboard never flashes the wrong theme. Server-rendered on purpose.
 */
const SCRIPT = `(function(){try{var s=localStorage.getItem("rcw:theme");var d=s?s==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;var e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light";}catch(_){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
