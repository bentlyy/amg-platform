export default function SiteHeader(){
  return (
    <header className="header"><div className="wrap header-inner">
<a className="logo" href="#inicio" aria-label="AMG, inicio">AMG<i>.</i><small>Portfolio</small></a>
<nav className="nav" id="nav" aria-label="Navegación principal"><a href="#proyectos" className="active">Proyectos</a><a href="#perfil">Perfil</a><a href="#tecnologia">Tecnología</a><a href="#open-source">Open Source</a><a href="#contacto">Contacto</a></nav>
<div className="right-nav"><a className="btn" href="https://portafolio.amgdeveloper.cl/hub" target="_blank" rel="noopener">Workspace <span aria-hidden="true">↗</span></a><button className="btn menu" aria-label="Abrir menú" aria-controls="nav" aria-expanded="false">☰</button></div>
</div></header>
  );
}
