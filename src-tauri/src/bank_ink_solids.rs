//! Native archive validation for editable 3D Ink v3 artwork.
//! No projection is saved: validate the model parameters and the square frame.
use serde_json::Value;
use std::collections::BTreeSet;

fn num(v: &Value, lo: f64, hi: f64) -> bool {
    v.as_f64().is_some_and(|x| x.is_finite() && x >= lo && x <= hi)
}

fn square(v: &Value) -> bool {
    let Some(c) = v.as_array().filter(|c| c.len() == 4) else { return false };
    let mut p = [[0f64; 2]; 4];
    for (out, xy) in p.iter_mut().zip(c) {
        let Some(a) = xy.as_array().filter(|a| a.len() == 2) else { return false };
        if !num(&a[0], 0., 210.) || !num(&a[1], 0., 297.) { return false; }
        *out = [a[0].as_f64().unwrap(), a[1].as_f64().unwrap()];
    }
    let u = [p[1][0] - p[0][0], p[1][1] - p[0][1]];
    let v = [p[3][0] - p[0][0], p[3][1] - p[0][1]];
    let l = u[0].hypot(u[1]);
    let tol = (l * 1e-8).max(1e-9);
    l >= 0.2 && (v[0].hypot(v[1]) - l).abs() <= tol
        && (u[0]*v[0] + u[1]*v[1]).abs() <= tol*l && u[0]*v[1] > u[1]*v[0]
        && (p[2][0]-p[0][0]-u[0]-v[0]).hypot(p[2][1]-p[0][1]-u[1]-v[1]) <= tol
}

// Vertex/edge/face indices must refer to the topology actually selected,
// not to an arbitrary numeric range or a syntactically valid string.
fn faces(kind: &str, n: usize) -> (usize, Vec<Vec<usize>>) {
    if kind=="solidIcosahedron" {return (12,vec![vec![0,8,2],vec![0,2,10],vec![0,6,4],vec![0,4,8],vec![0,10,6],vec![1,3,9],vec![1,11,3],vec![1,4,6],vec![1,9,4],vec![1,6,11],vec![2,5,7],vec![2,8,5],vec![2,7,10],vec![3,7,5],vec![3,5,9],vec![3,11,7],vec![4,9,8],vec![5,8,9],vec![6,10,11],vec![7,11,10]]);}
    if kind=="solidDodecahedron" {return (20,vec![vec![0,12,1,17,16],vec![0,16,2,10,8],vec![0,8,4,14,12],vec![1,9,11,3,17],vec![1,12,14,5,9],vec![2,16,17,3,13],vec![2,13,15,6,10],vec![3,11,7,15,13],vec![4,18,19,5,14],vec![4,8,10,6,18],vec![5,19,7,11,9],vec![6,15,7,19,18]]);}
    if kind == "solidOctahedron" {
        return (6, (0..4).flat_map(|i| { let j=(i+1)%4; [vec![i,j,4],vec![j,i,5]] }).collect());
    }
    let pyramid = matches!(kind, "solidPyramid"|"solidRegularPyramid"|"solidTetrahedron");
    let mut f:Vec<Vec<usize>>=vec![(0..n).rev().collect()];
    if !pyramid { f.push((n..n*2).collect()); }
    for i in 0..n { let j=(i+1)%n; f.push(if pyramid {vec![i,j,n]} else {vec![i,j,j+n,i+n]}); }
    (if pyramid {n+1} else {n*2}, f)
}

pub(super) fn valid_solid(s: &Value) -> bool {
    let (Some(kind),Some(p))=(s["solidKind"].as_str(),s["solid"].as_object()) else {return false};
    let dims: &[&str]=match kind {
        "solidCube"|"solidTetrahedron"|"solidOctahedron"|"solidIcosahedron"|"solidDodecahedron"=>&["side"],
        "solidBox"=>&["length","width","height"],
        "solidPyramid"|"solidTriPrism"|"solidHexPrism"=>&["side","height"],
        "solidCylinder"|"solidCone"=>&["radius","height"],
        "solidSphere"|"solidHemisphere"=>&["radius"],
        "solidPyramidFrustum"=>&["side","topSide","height"],
        "solidConeFrustum"=>&["radius","topRadius","height"],
        "solidRegularPrism"|"solidRegularPyramid"=>&["n","side","height"],
        "solidObliquePrism"=>&["n","side","height","shiftX","shiftY"],
        _=>return false,
    };
    let v=&s["solid"];
    let round=dims.contains(&"radius");
    let sections=kind!="solidHemisphere";
    if s["lineStyle"]!="solid" || !s["fill"].is_null() || !square(&s["points"])
        || !v["hidden"].is_boolean() || !num(&v["azimuth"],-180.,180.) || !num(&v["elevation"],-90.,90.)
        || !(v["projection"]=="orthographic" || !round && v["projection"]=="perspective") {return false;}
    if !dims.iter().all(|k| match *k {
        "n"=>num(&v[*k],3.,12.) && v[*k].as_f64().unwrap().fract()==0.,
        "shiftX"|"shiftY"=>num(&v[*k],-100.,100.),
        _=>num(&v[*k],0.1,100.),
    }) {return false;}
    if !p.iter().all(|(k,x)| match &k[..] {
        "hidden"|"projection"|"azimuth"|"elevation"=>true,
        "axis"=>round && x.is_boolean(),
        "section"=>sections && x.is_boolean(),
        "vertexNames"=>!round && x.is_boolean(),
        "faceOpacity"=>!round && num(x,0.,100.),
        "sectionTilt"=>sections && num(x,0.,180.),
        "sectionAzimuth"=>sections && num(x,-180.,180.),
        "sectionOffset"=>sections && num(x,-100.,100.),
        "sectionPoints"|"diagonal"|"measureLine"|"compareLine"=>!round,
        f=>dims.contains(&f),
    }) {return false;}
    if ["sectionPoints","diagonal","measureLine","compareLine"].iter().all(|k|!p.contains_key(*k)){return true;}
    let n=match kind {
        "solidTriPrism"|"solidTetrahedron"=>3,
        "solidHexPrism"=>6,
        "solidRegularPrism"|"solidRegularPyramid"|"solidObliquePrism"=>v["n"].as_f64().unwrap() as usize,
        _=>4,
    };
    let (vertices,faces)=faces(kind,n);
    let mut refs:BTreeSet<String>=(0..vertices).map(|i|format!("v:{i}")).collect();
    let mut edges=BTreeSet::new();
    for (f,ring) in faces.iter().enumerate() {
        for (i,&j) in ring.iter().enumerate() {
            let k=ring[(i+1)%ring.len()];
            let id=format!("{}:{}",j.min(k),j.max(k));refs.insert(format!("e:{id}"));edges.insert(id);
        }
        for i in 1..ring.len()-1 {refs.insert(format!("f:{f}:{i}"));}
    }
    if let Some(points)=p.get("sectionPoints") {
        let Some(a)=points.as_array().filter(|a|a.len()==3) else{return false};
        if !a.iter().all(|x|x.as_object().is_some_and(|o|o.len()==3) &&
            x["ref"].as_str().is_some_and(|r|refs.contains(r)) && num(&x["u"],0.,1.) && num(&x["v"],0.,1.)) {return false;}
    }
    for k in ["diagonal","measureLine","compareLine"] {
        if let Some(x)=p.get(k) {
            let Some(id)=x.as_str() else{return false};if id.len()>5{return false;}
            let Some((a,b))=id.split_once(':') else{return false};
            let (Ok(i),Ok(j))=(a.parse::<usize>(),b.parse::<usize>()) else{return false};
            if i>=j || j>=vertices || format!("{i}:{j}")!=id || k=="diagonal"&&edges.contains(id) {return false;}
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test] fn native_ink_solid_rejects_stale_topology_and_sheared_frames() {
        let mut s=json!({"shape":"art","kind":"solid3d","solidKind":"solidCube","points":[[10,12],[50,12],[50,52],[10,52]],"lineStyle":"solid","fill":null,
            "solid":{"side":4,"hidden":true,"azimuth":28,"elevation":20,"projection":"orthographic","section":true,"sectionPoints":[
                {"ref":"e:1:2","u":0.5,"v":0.33},{"ref":"e:3:7","u":0.5,"v":0.33},{"ref":"e:4:5","u":0.5,"v":0.33}]}});
        assert!(valid_solid(&s));
        s["solid"]["sectionPoints"][1]["ref"]=json!("e:0:6");assert!(!valid_solid(&s));
        s["solid"]["sectionPoints"][1]["ref"]=json!("e:3:7");s["points"][2][0]=json!(48);assert!(!valid_solid(&s));
    }
}
