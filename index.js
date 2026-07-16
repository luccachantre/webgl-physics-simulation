'use strict';

let gl;
let particles = [];
const numParticles = 30;
const radius = 0.03;
const canvasSize = 1.0; // coordinate range from -1 to 1

const red = [1, 0, 0, 1];
const green = [0, 1, 0, 1];
const blue = [0, 0, 1, 1];
const obstacleColor = [0.7, 0.7, 0.7, 1.0];
const white = [1, 1, 1, 0.4];

let program;

let vPosition;

const obstacle = {
    position: vec2(0.0, 0.0)
};

const obstacleVertices = [
    vec4(-0.1, -0.1, 0, 1),
    vec4( 0.1, -0.1, 0, 1),
    vec4( 0.1,  0.1, 0, 1),
    vec4(-0.1, -0.1, 0, 1),
    vec4( 0.1,  0.1, 0, 1),
    vec4(-0.1,  0.1, 0, 1)
];

const particleVertices = [
    vec4(-radius, radius, 0, 1),
    vec4(-radius, -radius, 0, 1),
    vec4(radius, -radius, 0, 1),
    vec4(-radius, radius, 0, 1),
    vec4(radius, -radius, 0, 1),
    vec4(radius, radius, 0, 1)
]

const indicatorVertices = [
    vec4(-radius / 2 + 0.016, radius / 2, 0, 1),
    vec4(-radius / 2 + 0.016, -radius / 2, 0, 1),
    vec4(radius / 2 + 0.016, -radius / 2, 0, 1),
    vec4(-radius / 2 + 0.016, radius / 2, 0, 1),
    vec4(radius / 2 + 0.016, -radius / 2, 0, 1),
    vec4(radius / 2 + 0.016, radius / 2, 0, 1)
];

class Particle {
    constructor(position, velocity, color) {
        this.position = position;
        this.velocity = velocity;
        this.color = color;
        this.detectionRange = 0.3;
        this.maxSpeed = 0.5;

    }

    // Update position based on velocity
    update(dt) {

        this.addColorForces();
        this.addCenterObjectForce();
        this.addMouseForce();

        //limit max speed
        let speed = Math.sqrt(this.velocity[0]*this.velocity[0] + this.velocity[1]*this.velocity[1]);

        if (speed > this.maxSpeed) {
            this.velocity = scale(this.maxSpeed / speed, this.velocity);
        }
        
        //position should be calculated only after velocity is updated based on all the forces
        this.position = add(this.position, scale(dt, this.velocity));
    }

    /**
     *  Handles collisions between this particle and the four walls
     */
    handleWallCollisions() {
        if (this.position[0] > 1) { 
            //this.velocity[0] = -this.velocity[0]; //bounce back
            this.position[0] = -1;
        }

        if (this.position[0] < -1) {
            //this.velocity[0] = -this.velocity[0];
            this.position[0] = 1;
        }

        if (this.position[1] > 1) {
            //this.velocity[1] = -this.velocity[1];
            this.position[1] = -1;
        }

        if (this.position[1] < -1) {
            //this.velocity[1] = -this.velocity[1];
            this.position[1] = 1;
        }
    }

    /**
     * Handles collisions between this particle and another particle p.
     * @param p The other particle used for collision detection.
     */
    handleParticleCollisions(p) {
        let xDistance = this.position[0] - p.position[0];
        let yDistance = this.position[1] - p.position[1];
        let distanceBtwnPoints = Math.sqrt(xDistance * xDistance + yDistance * yDistance);

        
        
        if (distanceBtwnPoints < 2 * radius) { 
            //update color
            //red + green = green
            //red + blue = red
            //green + blue = blue
            switch (this.color){
                case red: 
                    if (p.color == green){
                        this.color = green;
                    } else if (p.color == blue) {
                        p.color = red;
                    }
                    break;
                case green:
                    if (p.color == blue){
                        this.color = blue;
                    } else if (p.color == red) {
                        p.color = green;
                    }
                    break;
                case blue:
                    if (p.color == red){
                        this.color = red;
                    } else if (p.color == green) {
                        p.color = blue;
                    }
                    break;
            }

        }

    }

    addColorForces() {
        let totalForce = vec2(0.0, 0.0);
        
        for (let p of particles) {
            if (p == this) continue; //check every particle but itself
            
            let r = subtract(p.position, this.position);
            let distance = Math.sqrt(r[0]*r[0] + r[1]*r[1]);
            
            if (distance < this.detectionRange && distance > 0) {
                let rNorm = normalize(r);
                let forceMagnitude = 0.0;
                
                //red is attracted to blue and repelled from green
                //blue is attracted to green and repelled from red
                //green is attracted to red and repelled from blue
                if (this.color == red) {
                    if (p.color == blue) {
                        forceMagnitude = 0.0015 / distance;
                    } else if (p.color == green) {
                        forceMagnitude = -0.0015 / distance;
                    } else if (p.color == red) { //separation/cohesion
                        if (distance > 0.1){
                            forceMagnitude = 0.0005;
                        } else if (distance <= 0.1) {
                            forceMagnitude = -0.0015;
                        }
                    }
                } else if (this.color == blue) {
                    if (p.color == green) {
                        forceMagnitude = 0.0015 / distance;
                    } else if (p.color == red) {
                        forceMagnitude = -0.0015 / distance;
                    } else if (p.color == blue) { 
                        if (distance > 0.1){
                            forceMagnitude = 0.0005;
                        } else if (distance <= 0.1) {
                            forceMagnitude = -0.0015
                        }
                    }
                } else if (this.color == green) {
                    if (p.color == red) {
                        forceMagnitude = 0.0015 / distance;
                    } else if (p.color == blue) {
                        forceMagnitude = -0.0015 / distance;
                    } else if (p.color == green) { 
                        if (distance > 0.1){
                            forceMagnitude = 0.0005;
                        } else if (distance <= 0.1) {
                            forceMagnitude = -0.0015;
                        }
                    }
                }
                
                let force = scale(forceMagnitude, rNorm);
                totalForce = add(totalForce, force);
            }
        }
        
        this.velocity = add(this.velocity, totalForce);
    }

    addCenterObjectForce() {
        let totalForce = vec2(0.0, 0.0);
        
        let r = subtract(this.position, obstacle.position);
        let distance = Math.sqrt(r[0]*r[0] + r[1]*r[1]);
        
        
        if (distance < this.detectionRange && distance > 0) {
            let rNorm = normalize(r);
            
            let f = 0.001 / (distance * distance);
            let Ff = scale(f, rNorm);
            totalForce = add(totalForce, Ff);
        }
        
        
        this.velocity = add(this.velocity, totalForce);
    }

    addMouseForce() {
        //I think this will be mostly the same as the add center object force, 
        //just replacing object with mouse
        let totalForce = vec2(0.0, 0.0);

        let r = subtract(this.position, mousePosition);
        let distance = Math.sqrt(r[0] * r[0] + r[1] * r[1]);


        if (distance < this.detectionRange && distance > 0) {
            let rNorm = normalize(r);

            let magnitude = 0.001;

            let f = magnitude / (distance * distance);
            let Ff = scale(f, rNorm);
            totalForce = add(totalForce, Ff);
        }


        this.velocity = add(this.velocity, totalForce);
    }

    // Draw particle as a point
    draw() {
        let offset = radius;

        let angle = Math.atan2(this.velocity[1], this.velocity[0]);
        let rotMatrix = rotateZ(angle * (180 / Math.PI));
        let translateMatrix = translate(this.position[0], this.position[1], 0);
        let finalMatrix = mult(translateMatrix, rotMatrix);
        gl.uniformMatrix4fv(modelMatrixLoc, false, flatten(finalMatrix));

        gl.bindBuffer(gl.ARRAY_BUFFER, particleBuffer);
        gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
        
        gl.uniform4fv(colorLoc, this.color)
        
        gl.drawArrays(gl.TRIANGLES, 0, particleVertices.length);


        gl.bindBuffer(gl.ARRAY_BUFFER, indicatorBuffer);
        gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
        
        gl.uniform4fv(colorLoc, white);
        
        gl.drawArrays(gl.TRIANGLES, 0, indicatorVertices.length);
    }
}

var modelMatrix;
var modelMatrixLoc;
let particleBuffer;
let obstacleBuffer;
let indicatorBuffer;

let colorLoc;

let mousePosition = vec2(100.0, 100.0); 
//start the mouse position away from zero 
// so theres not an invisible force when you load the paeg and dont move the mouse

// Initialize WebGL and simulation
function main() {
    const canvas = document.getElementById("webgl");

    gl = WebGLUtils.setupWebGL(canvas, null);
    if (!gl) { alert("WebGL isn't available"); return; }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.149, 0.133, 0.333, 0.8);
    program = initShaders(gl, "vshader", "fshader");
    gl.useProgram(program);

    obstacleBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, obstacleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(obstacleVertices), gl.STATIC_DRAW);

    particleBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, particleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(particleVertices), gl.STATIC_DRAW);

    indicatorBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, indicatorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(indicatorVertices), gl.STATIC_DRAW);

    vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    colorLoc = gl.getUniformLocation(program, "vColor");
    //we can make this uniform and not attrib because every object is a solid color

    modelMatrix = mat4();
	modelMatrixLoc = gl.getUniformLocation(program, "modelMatrix");
	gl.uniformMatrix4fv(modelMatrixLoc, false, flatten(modelMatrix));

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);


    // Create particles with random positions and velocities
    for (let i = 0; i < numParticles; ++i) {
        let color = [0, 0, 0, 1];
    switch (i % 3) {
        case 0: 
            color = red; 
            break;
        case 1: 
            color = green; 
            break;
        case 2: 
            color = blue; 
            break;
    }
        let position = vec2(Math.random() * 2 - 1, Math.random() * 2 - 1);
        let velocity = vec2((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5);
        particles.push(new Particle(position, velocity, color));
    }

    canvas.addEventListener("mousemove", (event) => {
        //get canvas position in pixels
        const rect = canvas.getBoundingClientRect();
        
        //convert mouse's browser location to it's location relative to canvas
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        //convert to normalized webgl coordinates (from -1 to 1, not just pixel distance)
        mousePosition[0] = (x / rect.width) * 2 - 1;
        mousePosition[1] = -((y / rect.height) * 2 - 1);
    })

    //keydown event just for checking mousePosition
    document.addEventListener("keydown", (event) => {
        if (event.key === 'a') {
            console.log(mousePosition);
        }
    })

    render();
}

// Collision detection and response between particles
function handleCollisionsBetweenParticles() {
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const pi = particles[i];
            const pj = particles[j];
            pi.handleParticleCollisions(pj);
        }
    }
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT);
    const dt = 0.01;

    //reset modelMatrix
    gl.uniformMatrix4fv(modelMatrixLoc, false, flatten(mat4()));

    //draw obstacle
    gl.bindBuffer(gl.ARRAY_BUFFER, obstacleBuffer);
    gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
    
    gl.uniform4fv(colorLoc, obstacleColor);
    
    gl.drawArrays(gl.TRIANGLES, 0, obstacleVertices.length);


    handleCollisionsBetweenParticles();

    for (let p of particles) {
        p.handleWallCollisions();
        p.update(dt);
        p.draw();
    }

    requestAnimationFrame(render);
}
