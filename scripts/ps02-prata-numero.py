"""An explicitly documented single-glyph extension; the upstream Prata does not draw №.
No outlines from another family: assemble N + masculine ordinal and a short rule from
Prata's own source. Neither the upstream files nor their names are modified. This
separate derivative has an original name, retains OFL and is NOT counted as a family.
"""
from pathlib import Path
import base64, hashlib, io, json, urllib.request
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
ROOT=Path(__file__).resolve().parents[1]
DOC=ROOT/'docs/licenses/photo-fonts'
CSS=ROOT/'src/styles/ps01-typefaces.css'
URL='https://raw.githubusercontent.com/google/fonts/c1f1a61cacbfa0bed4200a2565e231a88bb0a7a5/ofl/prata/Prata-Regular.ttf'
PIN='3b2b880737be3bda5f03554297b758516876157c88f9e3b3bae8fa1fc96a2c2c'
MARK='/* PS02 NUMERO SUPPLEMENT'
def main():
 with urllib.request.urlopen(URL,timeout=35) as r: raw=r.read()
 assert hashlib.sha256(raw).hexdigest()==PIN
 orig=TTFont(io.BytesIO(raw)); assert 0x2116 not in orig.getBestCmap()
 g=orig.getGlyphSet();pen=TTGlyphPen(None)
 g['N'].draw(pen);g['ordmasculine'].draw(TransformPen(pen,(1,0,0,1,739,0)))
 pen.moveTo((780,335));pen.lineTo((1202,335));pen.lineTo((1202,311));pen.lineTo((780,311));pen.closePath()
 fb=FontBuilder(1000,isTTF=True); fb.setupGlyphOrder(['.notdef','numero']);fb.setupCharacterMap({0x2116:'numero'});fb.setupGlyf({'.notdef':TTGlyphPen(None).glyph(),'numero':pen.glyph()});fb.setupHorizontalMetrics({'.notdef':(500,0),'numero':(1245,43)});fb.setupHorizontalHeader(ascent=1000,descent=-250)
 fb.setupNameTable({'familyName':'QX Numero Ink','styleName':'Regular','uniqueFontIdentifier':'QX Numero Ink 1','fullName':'QX Numero Ink Regular','psName':'QXNumeroInk-Regular','version':'Version 1.0','copyright':'Original Prata outlines copyright 2011 The Prata Project Authors. Numero assembly: Quantum Office. SIL Open Font License 1.1.','licenseDescription':'SIL Open Font License 1.1','licenseInfoURL':'https://openfontlicense.org'});fb.setupOS2(sTypoAscender=1000,sTypoDescender=-250,usWinAscent=1000,usWinDescent=250);fb.setupPost();fb.setupMaxp();fb.font['head'].created=fb.font['head'].modified=3600000000;fb.font.recalcTimestamp=False
 buf=io.BytesIO();fb.save(buf);data=buf.getvalue(); css=CSS.read_text('utf8').split(MARK)[0].rstrip()
 CSS.write_text(css+'\n'+MARK+' · Original Prata N + ordinal; see QX-Numero-Ink.json. */\n@font-face{font-family:"QXPS Prata";font-style:normal;font-weight:400;font-display:block;src:url(data:font/ttf;base64,'+base64.b64encode(data).decode()+') format("truetype");unicode-range:U+2116;}\n','utf8',newline='\n')
 (DOC/'QX-Numero-Ink.json').write_text(json.dumps({'title':'QX Numero Ink','subset':'U+2116 only','derivedFrom':'Prata: N, ordmasculine','source':URL,'sourceSHA256':PIN,'assetSHA256':hashlib.sha256(data).hexdigest(),'license':'SIL OFL 1.1, see prata.txt','countAsFamily':False},indent=2)+'\n','utf8',newline='\n')
if __name__=='__main__':main()
