import van from "vanjs-core";
import { Peer } from "peerjs";
import qrcode from "qrcode-generator";
import { SVG } from "@svgdotjs/svg.js";
import { Timeline, Tween, Easing } from "@tweenjs/tween.js";
import MathQuill from "mathquill";

var MQ = MathQuill.getInterface(2);

const { div, p, button, input } = van.tags;


var G = 6.67430*(10**(-11));

var aEarth = 149.59802296; // million km
var excentricityEarth = 0.0167086342;
var bEarth = Math.sqrt((1-excentricityEarth**2)*(aEarth**2));

var radiusEarth = 6.371000785 // million km
var radiusSun = 6.96342 // million km

var massEarth = 5.9*(10**24); // kg
var massSun = 1.9*(10**30); // kg
var fullTime = Math.sqrt((4*(Math.PI**2)*(aEarth**3))/(G*(massEarth+massSun)));


// TODO: add scale with px -> million km or similar in corner to show zoom
var canvas = SVG().addTo(document.body).id("canvas").viewbox(0,0,1000,1000);
var canvasel = document.getElementById("canvas");

var axisWeight = 2;
var planets = [];
class Planet {
    constructor(radius,width,height) {
        this.id = planets.length;
        this.a = width;
        this.b = height;
        this.theta = 2*Math.PI;
        this.r = radius;
        this.moving = false;

        // FIXME: probably trash!!
        this.axisMask = canvas.ellipse(0,0).center(500,500).radius(this.a,this.b).fill("white");
        let mask = canvas.mask().add(this.axisMask);
        this.background = canvas.foreignObject(this.a*2+axisWeight*4,this.b*2+axisWeight*2).center(500,500).add(SVG("<div id=\"background-"+this.id+"\" class=\"axisbg\">",true)).maskWith(mask);

        this.axis = canvas.ellipse(0,0).center(500,500).radius(this.a,this.b).stroke({color: "white", width: axisWeight}).fill("none");
        this.planet = canvas.circle(0).center(500,500).radius(this.r).fill("blue");

        this.scaleAxis();
        this.animate();

        planets.push(this);
    }

    scaleAxis() {
        this.excentricity = Math.sqrt(1-(this.b**2)/(this.a**2));
        this.offset = this.a*this.excentricity; // TODO: randomly invert or maybe even rotate?

        this.axis.radius(this.a,this.b);
        this.axis.center(500+this.offset,500);
        this.axisMask.radius(this.a,this.b);
        this.axisMask.center(500+this.offset-axisWeight/2,500);
        //this.background.size(this.a*2+axisWeight*4,this.b*2+axisWeight*2);
        //this.background.center(500+this.offset,500);
        this.background.size(this.a*2,this.a*2);
        this.background.center(500+this.offset,500);

        this.move(0); // update planet position
    }
    move(deltaTheta) {
        this.theta += deltaTheta;
        if (this.theta >= 4*Math.PI) { this.theta -= 2*Math.PI; }
        let x = this.x()
        this.planet.center(500+x+this.offset,500+x*Math.tan(this.theta))
        this.background.node.lastChild.style.background = `conic-gradient(from ${Math.atan2(x*Math.tan(this.theta), (x+this.offset))+0.5*Math.PI}rad at ${((this.a-this.offset)/(this.a*2)) * 100}% 50%, blue, red`;// #468FAF 0deg, #F0F8FF 1deg, transparent 1deg, transparent 360deg)`; // https://en.wikipedia.org/wiki/Atan2 thanx??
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
            this.move(0.005); // FIXME use deltatime to calculate degrees moved
        }
    }
}

/*
var axisCircle = document.getElementById("axis-c");
axisCircle.style.width = aEarth+"px";
axisCircle.style.transform = "translate(0,-"+(aEarth-bEarth)+"px)";
*/


// SUN
canvas.circle(0).radius(radiusSun).center(500,500).fill("yellow");

var circle = canvas.circle(0).radius(aEarth).center(500+(aEarth*excentricityEarth), 500+(aEarth-bEarth)).stroke({color: "red", width: axisWeight}).fill("none");
var planet0 = new Planet(radiusEarth,aEarth,bEarth);

// FIXME: tweening

function cloneCanvasVB() {
    let v = canvasel.viewBox.baseVal;
    return {
        x: v.x,
        y: v.y,
        width: v.width,
        height: v.height,
    };
}

function panAndZoom(oy,oz, ty,tz) {
    let og = cloneCanvasVB();
    let state = {z:1,y:0}
    let move = new Tween(state).to({y:ty-oy}, 300).easing(Easing.Back.InOut).onStart(() => { og = cloneCanvasVB(); }).onUpdate(() => {
        canvasel.setAttribute(
            "viewBox",
            `${og.x} ${og.y + state.y} ` +
            `${og.width} ${og.height}`
        );
    });
    
    let zoom = new Tween(state).to({z:tz/oz}, 500).easing(Easing.Quintic.In).onStart(() => { og = cloneCanvasVB(); }).onUpdate(() => {
        canvasel.setAttribute(
            "viewBox",
            `${og.x + (og.width - (og.width / state.z)) / 2} ` +
            `${og.y + (og.height - (og.height / state.z)) / 2} ` +
            `${og.width / state.z} ${og.height / state.z}`
        );
    });

    console.log(cloneCanvasVB());
    if (oz>tz) return new Timeline().add(zoom).add(move); // zoom out first
    return new Timeline().add(move).add(zoom);
}

van.add(document.body, () => div(button({onclick: async () => {
    let timeline = panAndZoom(0,1, (aEarth+0.75),1000);
    timeline.start();

    function animate(time) {
	    requestAnimationFrame(animate);
	    timeline.update(time);
    }
	requestAnimationFrame(animate);
}}, "step 1"),));
van.add(document.body, () => div(button({onclick: async () => {
    let timeline = panAndZoom((aEarth+0.75),1000, 0,1);
    timeline.start();

    function animate(time) {
	    requestAnimationFrame(animate);
	    timeline.update(time);
    }
	requestAnimationFrame(animate);
    // TODO: wait until zoomed out, then show qr
    
    // FIXME: make onjoin add a new planet to host and set var planet to own and display it on client
    var planet = new Planet(radiusEarth,40,40);
    async function slideSize(eventInstance, isA) {
        let s = eventInstance.target;

        if (isA) planet.a = Number(s.value);
        else planet.b = Number(s.value);
        if (planet.a < planet.b) planet.b = planet.a; 
        planet.scaleAxis();

        inputA.value = String(planet.a);
        inputB.value = String(planet.b);
    };
    // FIXME: give this to the users as input
    var inputA = input({type: "range", min: "40", max: "700", oninput: async eventInstance => slideSize(eventInstance, true)});
    var inputB = input({type: "range", min: "40", max: "400", oninput: async eventInstance => slideSize(eventInstance, false), style: "transform: rotate(-90deg);"});
    van.add(document.body, div(inputA, inputB));
}}, "step 2"),));




van.add(document.body, () => div(button({onclick: async () => {
    planets.forEach((p,i) => {
        setTimeout(function () {
            p.moving = true;
        }, i * 400); // stagger 100ms
    });
    // TODO: show math on side on host
    //
    // TODO: add button on client to start 3 sec timer
    // TODO: draw line to focus on timer start and end
    // TODO: fill in drawn keplersector and show area
}}, "step 3"),));

van.add(document.body, () => div(button({onclick: async () => {
    // TODO: remove planet on client
    // TODO: add quiz to solve for T**2 = ? with Fzp = Fg
    // TODO: maybe use latex and check for term equivalency at end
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
