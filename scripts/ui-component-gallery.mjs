/* Catalog uses the exact shell CSS supplied by the normal build, and the same
   Appearance implementation as the application. No network/assets, live user stores
   or second palette. The unbundled source also runs via a local HTTP server. */
export function bundleComponentGallery(styles,read) {
  const pure=['src/core/appearance.js','src/core/appearance-settings.js'].map(file=>
    read(file).replace(/^import .*?;\r?\n/gm,'').replace(/^export (?=(?:const|function) )/gm,'')).join('\n');
  return read('docs/components.html')
    .replace('<script src="../src/core/workspace-icons.js"></script>',()=>'<script>'+read('src/core/workspace-icons.js')+'</script>')
    .replace(/<script type="module">\s*import [^\n]+;\s*import [^\n]+;/,()=>'<script>\n'+pure+'\n')
    .replace('<link rel="stylesheet" href="../src/styles.css">',()=>'<style>'+styles+'</style>');
}
