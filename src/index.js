import van from "vanjs-core";
import { Peer } from "peerjs";
import qrcode from "qrcode-generator";

const { div, p, button } = van.tags;

var canvas = document.getElementById("canvas");


var G = 6.67430*(10**(-11));

var a = 149.59802296; // million km
var excentricity = 0.0167086342;
var b = Math.sqrt((1-excentricity**2)*(a**2));

var radiusPlanet = 6.371000785 // million km
var radiusSun = 6.96342 // million km

var axisc = document.getElementById("axis-c");
axisc.style.width = a+"px";

var axis0 = document.getElementById("axis-0");
axis0.style.width = a+"px";
axis0.style.height = b+"px";

var focus = document.getElementById("focus");
focus.style.transform = "translate("+a*excentricity+"px,0)"; // FIXME anime.js
focus.style.width = radiusSun+"px";

var massPlanet = 5.9*(10**24); // kg
var massSun = 1.9*(10**30); // kg
var fullTime = Math.sqrt((4*(Math.PI**2)*(a**3))/(G*(massPlanet+massSun)));


function xAt(radiants) {
    return (((radiants-0.5*Math.PI)%(2*Math.PI))/(2*Math.PI) >= 0.5 ? 1 : -1) * ((a*b)/(Math.sqrt((b**2)+(a**2)*(Math.tan(radiants)**2))));
}

//var circle = two.makeCircle(0, 0, radiusPlanet);
var pos = 2*Math.PI;
/*two.bind("update", function() {
    let x = xAt(pos);
    let y = x*Math.tan(pos);
    circle.position.set(x+ellipse.position.x,y+ellipse.position.y);
    pos += 0.01;
    if (pos >= 4*Math.PI) { pos = 2*Math.PI; }
});*/


// FIXME: tweening
van.add(document.body, () => div(button({onclick: async () => {
    canvas.style.transform = "translate("+(-20*a)+"px,0) scale(40)";
}}, "step 1"),));



const peer = new Peer();

const logger = function (data) {
    van.add(document.body, () => p(data));
};


function qrConnect(id) {
    conn = peer.connect(id)
    let i = 0;
    conn.on("open", function () {
        van.add(document.body, () => p("hi"));
        van.add(document.body, () => div(
            button(
                {onclick: async () => { conn.send(i); i++; } }, "Send i"
            ),
        ));
    });
}


const target = window.location.hash;
peer.on("open", function (id) {
    // connect to given id (e.g. via scanned qr)
    if (target) {
        qrConnect(target.slice(1));
        return;
    }

    // qr code generator on host
    let qr = qrcode(4, 'L');
    const url = window.location.origin+"#"+id;
    qr.addData(url);
    qr.make();
    
    // TODO: styling
    van.add(document.body, () => div(
        div({innerHTML: qr.createImgTag()}),
        p(url),
    ));
});



// host info
peer.on("connection", function (conn) {
    conn.on("data", logger);
});
