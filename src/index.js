import van from "vanjs-core";
import { Peer } from "peerjs";
import qrcode from "qrcode-generator";

const { div, p, button, input } = van.tags;

var canvas = document.getElementById("canvas");
canvas.style.transform = "scale(2)";



var G = 6.67430*(10**(-11));

var aEarth = 149.59802296; // million km
var excentricityEarth = 0.0167086342;
var bEarth = Math.sqrt((1-excentricityEarth**2)*(aEarth**2));

var radiusEarth = 6.371000785 // million km
var radiusSun = 6.96342 // million km

var massEarth = 5.9*(10**24); // kg
var massSun = 1.9*(10**30); // kg
var fullTime = Math.sqrt((4*(Math.PI**2)*(aEarth**3))/(G*(massEarth+massSun)));



var planets = [];
class Planet {
    constructor(identifier,radius,width,height) {
        this.id = identifier;
        this.a = width;
        this.b = height;
        this.theta = 2*Math.PI;
        this.r = radius;
        this.moving = false;

        van.add(canvas, div({id: "axis-"+planets.length, className: "axis"}));
        let ax = document.getElementById("axis-"+planets.length);
        this.axis = ax;

        van.add(canvas, div({id: "planet-"+planets.length, className: "planet"}));
        let pl = document.getElementById("planet-"+planets.length);
        this.planet = pl;
        this.planet.style.backgroundColor = "blue";
        
        this.scaleAxis();
        this.scalePlanet();
        this.animate();

        planets += this;
    }

    scaleAxis() {
        this.excentricity = Math.sqrt(1-(this.b**2)/(this.a**2));
        this.offset = this.a*this.excentricity - aEarth*excentricityEarth; // TODO: randomly invert or maybe even rotate?

        this.axis.style.width = this.a+"px";
        this.axis.style.height = this.b+"px";
        this.axis.style.transform = "translate("+this.offset/2+"px)";
        
        this.move(0); // update planet position
    }
    scalePlanet() {
        this.planet.style.width = this.r+"px";
        this.planet.style.height = this.r+"px";
    }
    move(deltaTheta) {
        this.theta += deltaTheta;
        if (this.theta >= 4*Math.PI) { this.theta = 2*Math.PI; }
        let x = this.x()
        this.planet.style.transform = "translate("+(x/2+this.offset/2)+"px,"+(x*Math.tan(this.theta))/2+"px)"; // FIXME tween
    }

    x() {
        return (((this.theta-0.5*Math.PI)%(2*Math.PI))/(2*Math.PI) >= 0.5 ? 1 : -1) * ((this.a*this.b)/(Math.sqrt((this.b**2)+(this.a**2)*(Math.tan(this.theta)**2))));
    }


    animate() {
        this.lastFrame = performance.now();
        this.animateInterval = setInterval(() => this.frame(), 0);
    }
    frame() {
        if (this.moving) {
            let nowish = performance.now();
            let delta = nowish-this.lastFrame;
            this.lastFrame = nowish;
            this.move(0.01); // FIXME use deltatime to calculate degrees moved
        }
    }
}


var axisCircle = document.getElementById("axis-c");
axisCircle.style.width = aEarth+"px";
axisCircle.style.transform = "translate(0,-"+(aEarth-bEarth)+"px)";

var planet0 = new Planet(-1,radiusEarth,aEarth,bEarth);

var focus = document.getElementById("focus");
focus.style.transform = "translate("+aEarth*excentricityEarth+"px,0)"; // FIXME tween
focus.style.width = radiusSun+"px";
focus.style.height = radiusSun+"px";




// FIXME: tweening
van.add(document.body, () => div(button({onclick: async () => {
    canvas.style.transform = "translate(0,"+(-300*aEarth)+"px) scale(600)";
}}, "step 1"),));
van.add(document.body, () => div(button({onclick: async () => {
    canvas.style.transform = "translate(0,0) scale(1)";
    // TODO: wait until zoomed out, then show qr
    
    // FIXME: make onjoin add a new planet to host and set var planet to own and display it on client
    var planet = new Planet(-1,radiusEarth,40,40);
    // FIXME: give this to the users as input
    var inputA = input({type: "range", min: "40", max: "700", oninput: async eventInstance => slideSize(eventInstance, true)});
    var inputB = input({type: "range", min: "40", max: "400", oninput: async eventInstance => slideSize(eventInstance, false), style: "transform: rotate(-90deg);"});
    van.add(document.body, div(inputA, inputB));
}}, "step 2"),));


async function slideSize(eventInstance, isA) {
    let s = eventInstance.target;

    if (isA) planet.a = Number(s.value);
    else planet.b = Number(s.value);
    if (planet.a < n.b) planet.b = n.a; 
    planet.scaleAxis();

    inputA.value = String(planet.a);
    inputB.value = String(planet.b);
};


van.add(document.body, () => div(button({onclick: async () => {
    // FIXME: start moving all in planets array staggered, client could do planet.moving=true but that wouldnt share code
    planet.moving = true;
    // TODO: show math on side on host
    //
    // TODO: add button on client to start 3 sec timer
    // TODO: draw line to focus on timer start and end
    // TODO: fill in drawn keplersector and show area
}}, "step 3"),));

van.add(document.body, () => div(button({onclick: async () => {
    // TODO: remove planet on client
    // TODO: add quiz to solve for T**2 = ? with Fzp = Fg
    //
    // TODO: on host just keep the planets cruising, maybe add a leaderboard for who is on what step
    // TODO: when a person finishes make it increase in size and suck in all other planets?
    // TODO: explain relevance of T**2 ~ a**2 somehow
}}, "step 4"),));




const peer = new Peer();

const logger = function (data) {
    van.add(document.body, () => p(data));
};


function qrConnect(id) {
    let conn = peer.connect(id);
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
        // TODO: hide circle maybe? clear canvas?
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
