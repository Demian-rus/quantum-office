"""EXAM-01: preserve 0.4.3 baseline, with narrowly reviewed visual deltas."""
import hashlib
import sys
from pathlib import Path
import fitz

# Exact 72 dpi crops from synthetic CI evidence 16696751128 (8ca97da).
# Each pair binds both sides; no pixels outside the rectangle may change.
# See docs/EXAM-01-BASELINE-DELTAS.md. Rectangles are half-open pixel bounds.
DELTAS = {
    ('practice-sheet.pdf', 2): ((185, 242, 400, 251),
        'a177071ca6402bec50b9db09874d1356d58126e435c6af83045ce70eacd1762d',
        '9a872ec8582c2d6c82a5d6e0f45e2684d62a1d45f9e09288beb67a65d573cad9'),
    ('practice-key.pdf', 1): ((32, 104, 559, 769),
        'ed1ad31bd1b07778b809dd151f0d940374ea63c256780af32d4fab0988e674b0',
        '1e1acf3430fea934bb6782ccdb00518af06fc6e27c533d11158e53ce88bbf72a'),
    ('practice-key.pdf', 2): ((32, 32, 556, 186),
        '9203bdf4cf248ebfacd22dab2a1579ae8511a4d3d4b533e511ef5750ddbb7753',
        '7f5a7f40e726355bb4ef36b1ed31bce208f6e477bc9f0406929915f1256ab7d7'),
    ('theory-notes.pdf', 1): ((55, 321, 542, 376),
        '92158747fa3170ccefabed96a9f6cc0c89631a16d235dc88f9caa397263295d6',
        '038f866d49abc8807a4ec4d6efcd15d0eef53e0dc78d710b8a2085d37dd6d305'),
    # 0.4.22: two occurrences of the Cyrillic subscript "kad" now have compact, correct spacing.
    ('theory-notes.pdf', 2): ((93, 340, 528, 380),
        '23196b8239c5c97aa7592d8917077dc456715311e15a5d53c0944c0de9f1a784',
        'e3b2d4bb854880dd962443f2764a357d9f60d19d8062745f90673a48f336bc52'),
}
ORDINALS = {1: {13: '1', 49: '2', 94: '3', 132: '4', 185: '5'}, 2: {0: '6'}}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def split_pixels(pix, rect):
    x0, y0, x1, y1 = rect
    assert 0 <= x0 < x1 <= pix.width and 0 <= y0 < y1 <= pix.height
    data = pix.samples
    inside, outside = [], []
    for y in range(pix.height):
        line = data[y * pix.stride:(y + 1) * pix.stride]
        if y0 <= y < y1:
            inside.append(line[x0 * pix.n:x1 * pix.n])
            outside.append(line[:x0 * pix.n] + line[x1 * pix.n:])
        else:
            outside.append(line)
    return digest(b''.join(inside)), digest(b''.join(outside))


def outside_words(page, rect):
    region = fitz.Rect(rect)
    # Block/line indices may change after reflow; preserve text and coordinates.
    return [w[:5] for w in page.get_text('words') if not region.intersects(fitz.Rect(w[:4]))]


def compare_page(name, i, a, b):
    errors = []
    def check(ok, label):
        if not ok:
            errors.append(label)
    check(a.rect == b.rect, 'page size')
    aa, bb = a.get_pixmap(matrix=fitz.Matrix(1, 1)), b.get_pixmap(matrix=fitz.Matrix(1, 1))
    same_size = (aa.width, aa.height, aa.n) == (bb.width, bb.height, bb.n)
    check(same_size, 'raster size')
    delta = DELTAS.get((name, i))
    if not delta:
        check(a.get_text('words') == b.get_text('words'), 'words or text positions')
        check(digest(aa.samples) == digest(bb.samples), 'raster changed')
        return errors
    rect, expected_old, expected_new = delta
    check(outside_words(a, rect) == outside_words(b, rect), 'unchanged-area words or positions')
    if same_size:
        ai, ao = split_pixels(aa, rect)
        bi, bo = split_pixels(bb, rect)
        check(ao == bo, 'raster changed outside reviewed area')
        check(ai == expected_old, 'historical crop changed: ' + ai)
        check(bi == expected_new, 'reviewed crop changed: ' + bi)
    if name == 'practice-key.pdf':
        old, new = [w[4] for w in a.get_text('words')], [w[4] for w in b.get_text('words')]
        expected = ORDINALS[i]
        check(all(j < len(old) and old[j] == value for j, value in expected.items()), 'historical ordinals')
        check(new == [expected[j] + '.' if j in expected else word for j, word in enumerate(old)], 'key text changed beyond ordinals')
    elif name == 'theory-notes.pdf':
        check(''.join(a.get_text().split()) == ''.join(b.get_text().split()), 'theory text/formula tokens changed')
    else:
        check(a.get_text('words') == b.get_text('words'), 'words or text positions')
    return errors


def main(before, after):
    failures = []
    for name in ('practice-sheet.pdf', 'practice-key.pdf', 'theory-notes.pdf'):
        try:
            with fitz.open(before / name) as old, fitz.open(after / name) as new:
                if len(old) != len(new):
                    failures.append((name, 'page count', len(old), len(new)))
                for i, (a, b) in enumerate(zip(old, new), 1):
                    try:
                        errors = compare_page(name, i, a, b)
                    except Exception as error:
                        errors = [repr(error)]
                    if errors:
                        failures.append((name, i, errors))
                    print('FAIL' if errors else 'PASS', name, i, '; '.join(errors) or 'strict raster and text checks')
        except Exception as error:
            failures.append((name, repr(error)))
    if failures:
        raise AssertionError(f'EXAM-01: {len(failures)} failures: {failures}')


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:3]))
