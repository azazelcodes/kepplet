import van from "vanjs-core";
const { div, p, button, input, "math-div":mathDiv } = van.tags;
import { Peer } from "peerjs";
var connections = {};
import qrcode from "qrcode-generator";
import { SVG } from "@svgdotjs/svg.js";
import { Timeline, Tween, Easing } from "@tweenjs/tween.js";
import "mathlive";
import { ComputeEngine } from '@cortex-js/compute-engine';

const ce = new ComputeEngine();
const mathlet = document.getElementById("mathlet");
const mathcon = document.getElementById("mathcontrols");
const mathin = document.getElementById("mathin");
const targetMath = "\\frac{4\\pi^2}{G\\cdot m}\\cdot r^3=T^2"; // hi solution is plaintext readable!
van.add(mathcon, () => div(
    button({onclick: async () => van.add(mathlet, () => mathDiv(mathin.value))}, "store"),
    button({onclick: async () => {
        if(mathlet.lastChild.tagName!="MATH-DIV")return;mathin.value=mathlet.lastChild.innerHTML;mathlet.lastChild.remove();
    }}, "unstore"),
    
    button({onclick: async () => {
        if(isMathEqual(mathin.value,targetMath))return; // FIXME: send to host that they won!
    }}, "check"),
));







var G = 6.67430*(10**(-11));

var aEarth = 149.59802296; // million km
var excentricityEarth = 0.0167086342;
var bEarth = Math.sqrt((1-excentricityEarth**2)*(aEarth**2));

var radiusEarth = 6.371000785 // million km
var radiusSun = 6.96342 // million km

var massEarth = 5.9722*(10**24); // kg
var massSun = 1.9884*(10**30); // kg

var timeScale = (60*60*24*365)/3 // 1 year every 3 sec?


// TODO: add scale with px -> million km or similar in corner to show zoom
var canvas = SVG().addTo(document.body).id("canvas").viewbox(0,0,1000,1000);
var canvasel = document.getElementById("canvas");

var axisWeight = 2;
var planets = {}; // connection label : planet (label -1 for hostonly)
class Planet {
    constructor(label,radius,mass,width,height) {
        this.id = label;
        this.a = width;
        this.b = height;
        this.theta = 2*Math.PI;
        this.r = radius;
        this.m = mass;
        this.moving = false;

        // FIXME: probably trash!!
        this.axisMask = canvas.ellipse(0,0).center(500,500).radius(this.a,this.b).fill("white");
        let mask = canvas.mask().add(this.axisMask);
        this.background = canvas.foreignObject(this.a*2+axisWeight*4,this.b*2+axisWeight*2).center(500,500).add(SVG("<div id=\"background-"+this.id+"\" class=\"axisbg\">",true)).maskWith(mask);

        this.axis = canvas.ellipse(0,0).center(500,500).radius(this.a,this.b).stroke({color: "white", width: axisWeight}).fill("none");
        this.planet = canvas.circle(0).center(500,500).radius(this.r).fill("blue");

        this.scaleAxis();
        this.animate();

        planets[this.id] = this;
    }

    scaleAxis() {
        this.fullTime = Math.sqrt((4*(Math.PI**2)*((this.a*(10**9))**3))/(G*(this.m+massSun))) / timeScale; // scale this.a from million km to m
        console.log(this.fullTime);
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
    }

    conicRadNow() {
        return Math.atan2(this.x()*Math.tan(this.theta), (this.x()+this.offset))+0.5*Math.PI;
    }
    hardConic(radS, radE) {
        return `transparent ${radS}rad, red ${radS}rad, red ${radE}rad, transparent ${radE}rad`
    }
    setConic(aradS,aradE, bradS,bradE) {
        this.background.node.lastChild.style.background = `conic-gradient(at ${((this.a-this.offset)/(this.a*2)) * 100}% 50%, ${this.hardConic(aradS,aradE)}, ${this.hardConic(bradS, bradE)}`;// #468FAF 0deg, #F0F8FF 1deg, transparent 1deg, transparent 360deg)`; // https://en.wikipedia.org/wiki/Atan2 thanx??
    }
    clearConic() {
        this.background.node.lastChild.style.background = "transparent";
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
            let delta = nowish-this.lastFrame; // in ms
            this.lastFrame = nowish;
            this.move(((2*Math.PI)/this.fullTime)*(delta/1000));
        }
    }


    delete() {
        this.axisMask.remove();
        this.background.remove();
        this.axis.remove();
        this.planet.remove();
        delete planets[this.id];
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
new Planet("-1",radiusEarth,massEarth,aEarth,bEarth); // EARTH!
var planet = undefined; // FIXME??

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
}}, "step 2"),));



// forPCPairs(function(id,planet,nthconnection))
function forPCPairs(callback) {
    let i = 0;
    for (const [c,p] of Object.entries(planets)) {
        callback(c,p,i);
        i++;
    };
}


van.add(document.body, () => div(button({onclick: async () => {
    forPCPairs((c,p,i) => {
        if (c != "-1") connections[c].send({"type": "startMove", "delay": i*400});
        setTimeout(function () {
            p.moving = true;
        }, i * 400); // stagger
    })
    // TODO: show math on side on host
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



function clientHandler(data) {
    switch (data.type) {
        case "startMove":
            setTimeout(function () {
                planet.moving = true;
            }, data.delay);
            // TODO: add button on client to start 3 sec timer
            // TODO: draw line to focus on timer start and end
            // TODO: fill in drawn keplersector and show area
            van.add(document.body, button({onclick: async () => {
                let now = planet.conicRadNow()
                planet.setConic(0,0, 0,0) // set conic tracing
                setTimeout(function () {
                    planet.setConic(now,planet.conicRadNow(), 0,0) // stop conic tracing
                }, 500);
                //setConic(aradS,aradE, bradS,bradE) {
                //clearConic() {
            }}, "start timer"));
            
        default: break;
    }
}

function qrConnect(id) {
    var conn = peer.connect(id);
    let i = 0;
    conn.on("open", function () {
        planet = new Planet("-1",radiusEarth,massEarth,40,40);
        async function slideSize(eventInstance, isA) {
            let s = eventInstance.target;

            if (isA) planet.a = Number(s.value);
            else planet.b = Number(s.value);
            if (planet.a < planet.b) planet.b = planet.a; 
            planet.scaleAxis();

            inputA.value = String(planet.a);
            inputB.value = String(planet.b);

            inputA.style.transform = `translate(${(planet.a/1000)*100}%, ${(planet.b/1000)*100}%)`;
        
            conn.send({"type": "scaleAxis", "a": planet.a, "b": planet.b})
        };
        var inputA = input({type: "range", min: "40", max: "700", oninput: async eventInstance => slideSize(eventInstance, true)});
        var inputB = input({type: "range", min: "40", max: "400", oninput: async eventInstance => slideSize(eventInstance, false), style: "transform: rotate(-90deg);"});
        van.add(document.body, div(inputA, inputB));
    });
    conn.on("data", clientHandler);
}


const target = window.location.hash;
peer.on("open", function (id) {
    // connect to given id (e.g. via scanned qr)
    if (target) {
        qrConnect(target.slice(1));
        // FIXME: clear planets 
        forPCPairs((c,p,i) => p.delete());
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



function hostHandler (client,data) {
    switch (data.type) {
        case "scaleAxis":
            let p = planets[client];        
            p.a = data.a;
            p.b = data.b;
            p.scaleAxis();

        default: break;
    }
};

// host info
peer.on("connection", function (conn) {
    connections[conn.label] = conn;
    // TODO: radius, mass?
    new Planet(conn.label,radiusEarth,massEarth,40,40);
    conn.on("data", (data) => hostHandler(conn.label,data));
});







/*
 * Source - https://tex.stackexchange.com/a/757976
 * Posted by Adarsh Pawar
 * Retrieved 2026-12-12, License - CC BY-SA 4.0
 */
/**
 * Compares a student's LaTeX response against a teacher's correct answer
 * using semantic evaluation.
 * @param {string} studentLatex - The raw LaTeX string from MathLive
 * @param {string} teacherLatex - The expected answer (single canonical form)
 * @returns {boolean} - True if mathematically equivalent
 */
export function isMathEqual(input, target) {
    if (!input || !target) return false;

    // 1. Sanitize Input
    // Remove purely visual LaTeX formatting that MathLive might inject
    // (e.g., large spaces, distinct bracket codes) ensuring a clean parse.
    const cleanIn = input.replace(/\\[,;!]/g, ' ');

    // 2. Parse Expressions
    // "ce.parse" converts LaTeX into a BoxedExpression (Abstract Syntax Tree)
    const inputCe = ce.parse(cleanIn);
    const targetCe = ce.parse(target);

    // 3. Comparison Logic
    // CHECK A: Direct Equivalence
    // This handles simplification, commutativity, and associativity.
    // Example: "11/3" == "3 2/3" or "x+y" == "y+x"
    if (inputCe.isEqual(targetCe)) {
        return true;
    }

    // CHECK B: Equation Logic (LHS = RHS)
    // If the input is an equation (contains '='), we must handle side-swapping.
    // Standard .isEqual() might treat "a=b" and "b=a" as different statements.
    if (inputCe.head === 'Equal' && targetCe.head === 'Equal') {
        const iLHS = inputCe.op1; // InLeft
        const iRHS = inputCe.op2; // InRight
        const tLHS = targetCe.op1; // TarLeft
        const tRHS = targetCe.op2; // TarRight

        // Check if sides swapped
        // (InL == TarR) AND (InR == TarL)
        if (iLHS.isEqual(tRHS) && iRHS.isEqual(tLHS)) {
            return true;
        }
    }

    // CHECK C: Symbolic Simplification (Optional/Advanced)
    // Useful for exponents. Checks if simplified versions match.
    // Example: Student enters "3^2 * 3^4", Teacher expected "3^6"
    try {
        if (inputCe.simplify().isEqual(targetCe.simplify())) {
            return true;
        }
    } catch (e) {
        return false;
    }

    return false;
}
