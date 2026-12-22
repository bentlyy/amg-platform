export default function PortfolioFooter({ isHome = true }: { isHome?: boolean }){
  return (
    <footer className="wrap footer"><span>© 2026 Alejandro Muñoz Garay</span><a href="https://amgdeveloper.cl" target="_blank" rel="noopener">AMG Developer ↗</a><a href={isHome?"#inicio":"/#inicio"}>Volver arriba ↑</a></footer>
  );
}
