export default function ProjectDialog(){
  return (
    <>
      <dialog id="case-dialog" aria-labelledby="dialog-title"><div className="dialog-head"><small>Estudio de caso</small><button className="close" aria-label="Cerrar estudio de caso">?</button></div><div className="dialog-content" id="case-body"></div></dialog>
      <dialog id="image-dialog" className="lightbox" aria-label="Captura ampliada"><div className="dialog-head"><small>Captura del proyecto</small><button className="close" aria-label="Cerrar imagen">?</button></div><img id="large-image" alt="Captura ampliada" /></dialog>
    </>
  );
}
