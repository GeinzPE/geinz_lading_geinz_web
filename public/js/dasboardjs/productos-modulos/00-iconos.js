export const ICONOS = {
  horario:     "../../../img/iconos_dasboard/reloj_icon.png",//
  variantes:   "../../../img/iconos_productos/variantes.png",///
  sugerir:     "../../../img/iconos_productos/sugerir.png",
  mayus:       "../../../img/iconos_productos/mayus.png",
  camara:      "../../../img/iconos_dasboard/camara_icon.png",// 
  bolsa:       "../../../img/iconos_productos/bolsa.png",//
  stock:       "../../../img/iconos_productos/stok.png",///
  produccion:  "../../../img/iconos_productos/produccion.png",///
  calendario:  "../../../img/iconos_productos/calendario.png",///
  fecha:       "../../../img/iconos_productos/calendario.png",///
  descuento:   "../../../img/iconos_productos/descuento.png",///
  agotadoHoy:  "../../../img/iconos_productos/agotadoHoy.png",///
  alerta:      "../../../img/iconos_perfil/campana_icon.png",//
  ok:          "../../../img/iconos_productos/ok.png",///
  espera:      "../../../img/iconos_productos/espera.png",///
};

export const ico = (k, t = 16) =>
  ICONOS[k]
    ? `<img src="${ICONOS[k]}" alt="" width="${t}" height="${t}" style="display:inline-block;vertical-align:-3px;object-fit:contain">`
    : "";