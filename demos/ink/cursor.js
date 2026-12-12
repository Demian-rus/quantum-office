// Shared by the two prototype hosts. Diameter is measured in screen CSS pixels.
function QuantumInkCursor(tool, style, zoom) {
  const diameter = tool === 'pen' ? 5 : tool === 'eraser' ? style.eraserPx : style.widthMm * 96/25.4 * zoom;
  const center = Math.ceil(diameter/2)+2, color = style.color || '#345564';
  const circle = '<circle cx="'+center+'" cy="'+center+'" r="'+diameter/2+'"';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+2*center+'" height="'+2*center+'">'+
    circle+' fill="none" stroke="white" stroke-width="2"/>'+circle+' fill="'+(tool==='pen'?color:'none')+'" stroke="'+color+'"/></svg>';
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'") '+center+' '+center+', auto';
}
