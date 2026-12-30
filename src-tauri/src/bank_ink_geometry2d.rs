//! Native preflight for parametric planar Ink geometry. The outer validator owns page bounds and common art paint fields.
use serde_json::Value;
use std::collections::BTreeSet;

pub(super) fn valid_geometry2d(stroke: &Value) -> bool {
    let g = &stroke["geom"];
    let t = match g["type"].as_str() { Some(t) => t, None => return false };
    let frame = matches!(t,"rectangle"|"square"|"roundRect"|"ellipse"|"circle"|"rightTriangle"|"isosceles"|"equilateral"|"rhombus"|"parallelogram"|"trapezoid"|"regular"|"sector"|"segment"|"ring"|"arcAngle"|"axes"|"angle"|"rightAngle"|"callout"|"trapezoidMid");
    let line = matches!(t,"line"|"dashLine"|"arrow"|"doubleArrow"|"vector"|"dimension"|"numberline"|"ticks"|"parallel"|"numberInterval");
    let three = matches!(t,"triangle"|"perpendicular"|"tangent"|"arc"|"polyline"|"curve"|"chordPerp"|"twoTangents"|"sharedAngles");
    let tri = matches!(t,"triangle"|"rightTriangle"|"isosceles"|"equilateral");
    let equal = matches!(t,"square"|"circle"|"regular"|"equilateral"|"sector"|"segment"|"ring"|"arcAngle"|"rhombus");
    let closed = matches!(t,"rectangle"|"square"|"roundRect"|"ellipse"|"circle"|"triangle"|"rightTriangle"|"isosceles"|"equilateral"|"rhombus"|"parallelogram"|"trapezoid"|"regular"|"sector"|"segment"|"ring"|"callout"|"polygon"|"trapezoidMid");
    let integer = |v:&Value,min:u64,max:u64| v.as_f64().is_some_and(|x| x.is_finite() && x.fract()==0.0 && x>=min as f64 && x<=max as f64);
    let bounds = |v:&Value,lo:f64,hi:f64| v.as_f64().is_some_and(|x| x.is_finite() && x>=lo && x<=hi);
    let labels = g["labels"].as_array();
    let marks = g["marked"].as_array();
    let derived = g["derived"].as_array();
    let unique_marks = |a:&[Value]| a.iter().filter_map(|v|v.as_f64().map(|n|n as u64)).collect::<BTreeSet<_>>().len()==a.len();
    let unique_names = |a:&[Value]| a.iter().filter_map(Value::as_str).collect::<BTreeSet<_>>().len()==a.len();
    if !frame && !line && !three && t!="polygon" || !closed && !stroke["fill"].is_null()
        || !integer(&g["sides"],3,16) || !bounds(&g["angle"],1.0,359.0) || !bounds(&g["inner"],0.1,0.95)
        || !g["caption"].as_str().is_some_and(|x|x.encode_utf16().count()<=80)
        || !labels.is_some_and(|a|a.len()<=16 && a.iter().all(|v|v.as_str().is_some_and(|s|s.encode_utf16().count()<=24)))
        || !marks.is_some_and(|a|a.len()<=16 && a.iter().all(|v|integer(v,0,15)) && unique_marks(a))
        || !derived.is_some_and(|a|(tri || a.is_empty()) && a.len()<=5 && a.iter().all(|v|matches!(v.as_str(),Some("height"|"median"|"bisector"|"incircle"|"circumcircle"))) && unique_names(a)) {return false;}
    let Some(points)=stroke["points"].as_array() else { return false; };
    if t=="polygon" {if !(3..=16).contains(&points.len()){return false;}} else if points.len() != (if frame {4} else if line {2} else {3}) {return false;}
    let mut p=[[0.0f64;2];16];
    for (i,pair) in points.iter().enumerate(){let Some(pair)=pair.as_array() else{return false;}; if pair.len()!=2{return false;}
        for (j,v) in pair.iter().enumerate(){let Some(n)=v.as_f64() else{return false;};if !n.is_finite(){return false;}p[i][j]=n;}}
    let u=[p[1][0]-p[0][0],p[1][1]-p[0][1]];let w=u[0].hypot(u[1]);
    if line{return w>=0.03;}if !frame{return true;}
    let v=[p[3][0]-p[0][0],p[3][1]-p[0][1]];let h=v[0].hypot(v[1]);
    w>=1e-6 && h>=1e-6 && (u[0]*v[0]+u[1]*v[1]).abs()<=(w*h).max(1.0)*1e-6 &&
       (p[1][0]+v[0]-p[2][0]).hypot(p[1][1]+v[1]-p[2][1])<=1e-5 && (!equal || (w-h).abs()<=1e-5)
}
