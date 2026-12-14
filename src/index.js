import van from "vanjs-core";
const { div, p, button, input, span, "math-div":mathDiv } = van.tags;
import { Peer } from "peerjs";
var connections = {};
var host = false;
import qrcode from "qrcode-generator";
import { SVG } from "@svgdotjs/svg.js";
import { Timeline, Tween, Easing } from "@tweenjs/tween.js";
import confetti from "canvas-confetti";

import "mathlive";
import { ComputeEngine } from '@cortex-js/compute-engine';

const ce = new ComputeEngine();
const mathlet = document.getElementById("mathlet");
const mathcon = document.getElementById("mathcontrols");
const mathin = document.getElementById("mathin");
const targetMath = "\\frac{4\\pi^2}{G\\cdot m}\\cdot r^3=T^2"; // hi solution is plaintext readable!
van.add(mathcon, () => div(
    button({onclick: async () => { van.add(mathlet, mathDiv(mathin.value)); mathlet.scrollTop = mathlet.scrollHeight; }}, "Zwischenschritt"),
    button({onclick: async () => {
        let lastmath = mathlet.lastChild;
        if (lastmath.tagName != "MATH-DIV") return;
        mathin.value = lastmath.innerHTML;
        if (lastmath.id != "basemath") lastmath.remove();
    }}, "Zur\u{00FC}ck"),

    button({onclick: async () => {
        if (isMathEqual(mathin.value, targetMath)) {
            connection.send({ "type": "mathsolve" });
            mathlet.remove();
            fireConfettiCone();
        }
    }}, "Abgeben"),
));
van.add(mathlet, mathDiv({id: "basemath"},mathin.value));

function fireConfettiCone() {
    var count = 200;
    var defaults = {
        origin: { y: 0.7 }
    };

    function fire(particleRatio, opts) {
        confetti({
            ...defaults,
            ...opts,
            particleCount: Math.floor(count * particleRatio)
        });
    }

    fire(0.25, {
        spread: 26,
        startVelocity: 55,
    });
    fire(0.2, {
        spread: 60,
    });
    fire(0.35, {
        spread: 100,
        decay: 0.91,
        scalar: 0.8
    });
    fire(0.1, {
        spread: 120,
        startVelocity: 25,
        decay: 0.92,
        scalar: 1.2
    });
    fire(0.1, {
        spread: 120,
        startVelocity: 45,
    });
}



var G = 6.67430*(10**(-11));

var aEarth = 149.59802296; // million km
var eccentricityEarth = 0.0167086342;
var bEarth = Math.sqrt((1-eccentricityEarth**2)*(aEarth**2)); // calc from a => million km

var radiusEarth = 6.371000785 // million km
var radiusSun = 6.96342 // million km

var massEarth = 5.9722*(10**24); // kg
var massSun = 1.9884*(10**30); // kg

var timeScale = (60*60*24*365)/3 // 1 year every 3 sec


var canvas = SVG().addTo(document.body).id("canvas").viewbox(0,0,1000,1000);
var canvasel = document.getElementById("canvas");
var scale = div({id: "scale"},div(),span(""))
function scaleScale() {
    // canvasel viewbox width / canvasel width => units / px
    // 1 unit = 1 million km
    // => (units / px) * scale length = scale in units = scale in 1 million km
    let up = canvasel.viewBox.baseVal.width / canvasel.getBoundingClientRect().width;
    scale.lastChild.innerText = `${(up * scale.firstChild.getBoundingClientRect().width).toFixed(2)} millionen km`;
}
van.add(document.body, scale);
scaleScale();

/*
var area = p("");
van.add(document.body, area);
*/

function hardConic(radS, radE) {
    return `transparent ${radS}rad, red ${radS}rad, red ${radE}rad, transparent ${radE}rad`
}

var axisWeight = 2;
var planets = {}; // connection label : planet (label -1 for hostonly)
class Planet {
    constructor(label,radius,mass,width,height) {
        this.id = label;
        this.a = width;
        this.b = height;
        this.theta = 0;
        this.m = mass;
        this.moving = false;
        // FIXME FIXME FIXME FIXME FIXME FIXME FIXME!!!!!!!!
        this.measureA = 0;
        this.measureB = 0;
        this.measuring = false;

        if (!host) {
            // FIXME: probably trash!!
            this.axisMask = canvas.ellipse(0,0).center(500,500).radius(this.a,this.b).fill("white");
            let mask = canvas.mask().add(this.axisMask);
            this.background = canvas.foreignObject(this.a*2+axisWeight*4,this.b*2+axisWeight*2).center(500,500).add(SVG("<div id=\"background-"+this.id+"\" class=\"axisbg\">",true)).maskWith(mask);
        }

        this.axis = canvas.ellipse(0,0).center(500,500).radius(this.a,this.b).stroke({color: "white", width: axisWeight}).fill("none");
        this.planet = canvas.circle(0).center(500,500).radius(radius).fill("blue");

        this.scaleAxis();
        this.animateInterval = setInterval(() => this.frame(), 0);

        planets[this.id] = this;
    }

    scaleAxis() {
        this.fullTime = Math.sqrt((4*(Math.PI**2)*((this.a*(10**9))**3))/(G*(this.m+massSun))) / timeScale; // scale this.a from million km to m
        this.eccentricity = Math.sqrt(1-(this.b**2)/(this.a**2));
        this.eccentricity = this.eccentricity == 0 ? 0.00000000001 : this.eccentricity; // cheat for eccentricity 0 (perfect circle, diving by 0)
        this.offset = this.a*this.eccentricity; // TODO: randomly invert or maybe even rotate?

        this.axis.radius(this.a,this.b);
        this.axis.center(500+this.offset,500);
        if (!host) {
            this.axisMask.radius(this.a,this.b);
            this.axisMask.center(500+this.offset-axisWeight/2,500);
            this.background.size(this.a*2,this.a*2);
            this.background.center(500+this.offset,500);

            this.measureA = 0;
            this.measureB = 0;
            this.measuring = false;
        }

        this.move(0); // update planet position
    }
    move(deltaTheta) {
        this.theta += deltaTheta;
        if (this.theta >= 2*Math.PI) { this.theta -= 2*Math.PI; }
        let pos = this.posAt(this.theta);
        this.planet.center(500+pos.x,500+pos.y)

        // fuckass workarounds
        if (!host) {
            if (this.measuring) this.measureB = this.theta;
            this.setConic(this.measureA,this.measureB)
            //area.innerText = `${this.keplerSector(this.measureA,this.measureB)} millionen km^2`;
            //area.innerText = `${(-this.conicAt(this.measureA))*(180/Math.PI)}`;
        }
    }

    /*
    somethingSomething(rad) {
        let deg = rad*(180/Math.PI);
        return 2*Math.atan(Math.sqrt((1-this.eccentricity)/(1+this.eccentricity))*Math.tan(deg/2))-this.eccentricity*Math.sqrt(1-(this.eccentricity**2))*(Math.sin(deg)/(1+this.eccentricity*Math.cos(deg)))
    }
    keplerSector(radS,radE) {
        let sradS = this.conicAt(radS)+0.5*Math.PI;
        let sradE = this.conicAt(radE)+0.5*Math.PI;
        sradE += (sradE < sradS) ? 2*Math.PI : 0;
        return (this.a*this.b)/2*Math.abs(this.somethingSomething(sradE)-this.somethingSomething(sradS))
    }
    */

    applyColor(hsl) {
        this.planet.fill(hsl);
        this.axis.stroke({color: hsl, opacity: 0.88, width: axisWeight});
    }

    posAt(rad) {
        let d = (this.a/this.eccentricity)-this.offset;
        let r = (this.eccentricity*d)/(1+this.eccentricity*Math.cos(rad));
        let y = r*Math.sin(rad);
        let x = r*Math.cos(rad)+2*this.offset;
        return {"x":x,"y":y};
    }
    conicAt(rad) {
        let pos = this.posAt(rad);
        let deg = Math.atan(pos.y/pos.x);
        deg += (pos.x < 0) ? Math.PI : 0
        return deg
    }
    setConic(radS,radE) {
        let sradS = this.conicAt(radS)+0.5*Math.PI;
        let sradE = this.conicAt(radE)+0.5*Math.PI;
        sradE += (sradE < sradS) ? 2*Math.PI : 0;
        this.background.node.lastChild.style.background = `conic-gradient(from ${sradS}rad at ${((this.a-this.offset)/(this.a*2)) * 100}% 50%, ${hardConic(0,sradE-sradS)}`;// #468FAF 0deg, #F0F8FF 1deg, transparent 1deg, transparent 360deg)`; // https://en.wikipedia.org/wiki/Atan2 thanx??
    }
    clearConic() {
        this.background.node.lastChild.style.background = "transparent";
    }

    animate() {
        this.moving = true;
        this.lastFrame = performance.now();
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

// SUN
canvas.circle(0).radius(radiusSun).center(500,500).fill("yellow");

var circle = canvas.circle(0).radius(aEarth).center(500+(aEarth*eccentricityEarth), 500+(aEarth-bEarth)).stroke({color: "red", width: axisWeight}).fill("none");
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
        scaleScale();
    });

    let zoom = new Tween(state).to({z:tz/oz}, 500).easing(Easing.Quintic.In).onStart(() => { og = cloneCanvasVB(); }).onUpdate(() => {
        canvasel.setAttribute(
            "viewBox",
            `${og.x + (og.width - (og.width / state.z)) / 2} ` +
            `${og.y + (og.height - (og.height / state.z)) / 2} ` +
            `${og.width / state.z} ${og.height / state.z}`
        );
        scaleScale();
    });

    if (oz>tz) return new Timeline().add(zoom).add(move); // zoom out first
    return new Timeline().add(move).add(zoom);
}

var steps = div({style: "display: flex; justify-content: space-between; width: 82px;"});

van.add(steps, () => div(button({onclick: async () => {
    let timeline = panAndZoom(0,1, (aEarth+0.75),1000);
    timeline.start();

    function animate(time) {
	    requestAnimationFrame(animate);
	    timeline.update(time);
    }
	requestAnimationFrame(animate);
}}, "1"),));
van.add(steps, () => div(button({onclick: async () => {
    let timeline = panAndZoom((aEarth+0.75),1000, 0,1);
    timeline.start();

    function animate(time) {
	    requestAnimationFrame(animate);
	    timeline.update(time);
    }
    requestAnimationFrame(animate);
    // TODO: wait until zoomed out, then show qr
    document.getElementById("qr").style.visibility = "visible";
}}, "2"),));



// forPCPairs(function(id,planet,nthconnection))
function forPCPairs(callback) {
    let i = 0;
    for (const [c,p] of Object.entries(planets)) {
        callback(c,p,i);
        i++;
    };
}


van.add(steps, () => div(button({onclick: async () => {
    forPCPairs((c,p,i) => {
        if (c != "-1") connections[c].send({"type": "startMove", "delay": i*400});
        setTimeout(function () {
            p.animate();
        }, i * 400); // stagger
    })
    // TODO: show math on side on host

}}, "3"),));

van.add(steps, () => div(button({onclick: async () => {
    forPCPairs((c,p,i) => {
        if (c != "-1") connections[c].send({"type": "letsmath"});
    })

    // TODO: on host just keep the planets cruising, maybe add a leaderboard for who is on what step
    // TODO: when a person finishes make it increase in size and suck in all other planets?
    // TODO: explain relevance of T**2 ~ a**3 somehow
}}, "4"),));


const peer = new Peer();

function clientHandler(data) {
    switch (data.type) {
        case "startMove":
            if (document.getElementById("timerbutt")) return;
            setTimeout(function () {
                planet.animate();
            }, data.delay);
            // TODO: add button on client to start 3 sec timer
            // TODO: draw line to focus on timer start and end
            // TODO: fill in drawn keplersector and show area
            // guess Im not fwiquin showin the area
            van.add(document.body, button({onclick: async () => {
                planet.measureA = planet.theta;
                planet.measuring = true;
                setTimeout(function () {
                    planet.measuring = false;
                }, 500);
            }, id: "timerbutt" }, "Sektor zeichnen"));
            break;

        case "letsmath":
            canvasel.remove();
            scale.remove();
            document.getElementById("axiscontrols").remove();
            document.getElementById("timerbutt").remove();
            mathlet.style.visibility = "visible";
            break;

        default: break;
    }
}

var connection = undefined;
function qrConnect(id) {
    connection = peer.connect(id);
    let i = 0;
    connection.on("open", function () {
        planet = new Planet("-1",radiusEarth,massEarth,40,40);
        async function slideSize(eventInstance, isA) {
            let s = eventInstance.target;

            let n = Number(s.value);
            n = n >= 40 ? n : 40;
            if (isA) planet.a = n;
            else planet.b = n;
            if (planet.a < planet.b) planet.b = planet.a;
            planet.scaleAxis();

            inputA.value = String(planet.a);
            inputB.value = String(planet.b);

            let rect = planet.background.node.lastChild.getBoundingClientRect();
            inputA.style.left = `${rect.left}px`
            inputB.style.left = `${rect.left+(rect.width/2)-8}px`

            connection.send({"type": "scaleAxis", "a": planet.a, "b": planet.b})
        };
        var inputA = input({type: "range", min: "0", max: "500", value: "40", oninput: async eventInstance => slideSize(eventInstance, true), style: "width: 100svh"});
        var inputB = input({type: "range", min: "0", max: "400", value: "40", oninput: async eventInstance => slideSize(eventInstance, false), style: `writing-mode: vertical-rl; direction: ltr; vertical-align: middle; top: 50%; height: ${(400/500)*100/2}svh; width: 16px`});
        van.add(document.body, div({id: "axiscontrols"}, inputA, inputB));

        // make the scaling take effect
        function resizeInputs() {
            inputA.dispatchEvent(new Event('input', { bubbles: true }));
            inputB.dispatchEvent(new Event('input', { bubbles: true }));
        }
        window.addEventListener('resize', resizeInputs);
        resizeInputs();

        let hsl = get_random_color();
        connection.send({"type": "recolor", "hsl": hsl});
        planet.applyColor(hsl);
    });
    connection.on("data", clientHandler);
}


const target = window.location.hash;
peer.on("open", function (id) {
    // connect to given id (e.g. via scanned qr)
    if (target) {
        qrConnect(target.slice(1));
        forPCPairs((c,p,i) => p.delete());
        return;
    }

    // get rid of client only preload
    mathlet.remove();
    host = true;
    van.add(document.body, steps);

    // qr code generator on host
    let qr = qrcode(4, 'L');
    const url = window.location.origin+"#"+id;
    qr.addData(url);
    qr.make();
    van.add(document.body, () => div({id:"qr"},
        div({innerHTML: qr.createImgTag()}),
        p(url),
    ));
});


var winnerplanet = undefined;
function hostHandler (client,data) {
    let p = planets[client];
    switch (data.type) {
        case "recolor":
            p.applyColor(data.hsl);
            break;

        case "scaleAxis":
            p.a = data.a;
            p.b = data.b;
            p.scaleAxis();
            break;

        case "mathsolve":
            if (winnerplanet) return;
            winnerplanet = p;
            let state = { r: radiusEarth };
            let radiusUp = new Tween(state).to({ r: 3000 }, 8000).easing(Easing.Exponential.In).onUpdate(() => {
                console.log(state.r);
                console.log("radical!!");
                winnerplanet.planet.radius(state.r);
            }).start();
            function animate(time) {
                radiusUp.update(time);
                requestAnimationFrame(animate);
            }
            requestAnimationFrame(animate);
            break;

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





// https://codepen.io/amonus/pen/BJObaO
/**
 * Random HSL color generator
 * High contrast for black fonts
 * Saturation: 60%-100%
 * Lightness: 60%-80%
 */
function rand(min, max) {
  return min + Math.random() * (max - min);
}
function get_random_color() {
  let h = rand(0.1, 36.1).toFixed(2)*10;
  let s = rand(80, 100).toFixed(2);
  let l = rand(60, 80).toFixed(2);
  return `hsl(${h},${s}%,${l}%)`;
}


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
