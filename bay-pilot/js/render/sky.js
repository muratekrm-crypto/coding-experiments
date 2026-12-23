import * as THREE from '../../vendor/three.min.js';
import { U, env } from './uniforms.js';
import { HEAD, NOISE, MEDIUM, SKY } from './glsl.js';

// Sky backdrop: scattering table, sun and moon discs, stars and thin cirrus.
export class SkyDome {
  constructor(rev) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, depthWrite: false,
      uniforms: env({ uRX: U.uRX, uRY: U.uRY, uRZ: U.uRZ, uFar: { value: rev ? 0 : 1 }, uCirrus: { value: 0.35 }, uSunE: { value: new THREE.Vector3() }, tTrans: U.tTrans }),
      vertexShader: 'precision highp float; in vec3 position; out vec2 p; uniform float uFar; void main(){ p=position.xy; gl_Position=vec4(position.xy,uFar,1.); }',
      fragmentShader: HEAD + NOISE + MEDIUM + SKY + /* glsl */`
        in vec2 p; out vec4 o; uniform vec3 uRX,uRY,uRZ,uSunTrue,uMoonDir,uSunE,uSunCol; uniform float uNight,uTime,uCirrus; uniform sampler2D tNoise; uniform vec2 uWind;
        void main(){
          vec3 d=normalize(uRX*p.x+uRY*p.y+uRZ), c=skyLum(d); float up=smoothstep(-.02,.06,d.y);
          if(uNight>.02&&d.y>-.02){
            vec3 q=d*160.; vec3 a=abs(d); vec2 uv=a.x>a.y&&a.x>a.z?d.yz/a.x:(a.y>a.z?d.xz/a.y:d.xy/a.z); uv=uv*110.+vec2(a.x>a.y&&a.x>a.z?0.:(a.y>a.z?300.:700.),dot(sign(d),vec3(11.,23.,51.))); vec2 id=floor(uv); vec3 h=hash32(id+3.7);
            vec2 f=fract(uv)-.5-(h.xy-.5)*.7; float m=pow(h.z,95.)*1.2+step(.965,h.z)*.018, hi=smoothstep(.03,.42,d.y); c+=mix(vec3(1.,.82,.62),vec3(.72,.85,1.),h.x)*m*exp(-dot(f,f)*190.)*uNight*hi*.3;
            c+=vec3(1.,.63,.36)*uNight*(.0052*exp(-max(d.y,0.)*7.)+.0007);
            float mw=pow(max(0.,1.-abs(dot(d,normalize(vec3(.42,.35,.83))))*3.2),2.); c+=vec3(.55,.6,.8)*mw*(texture(tNoise,d.xz*1.7).r*.8+.2)*.0009*uNight*up;
          }
          if(uCirrus>0.&&d.y>.015){
            vec2 w=(uCam.xz+d.xz/max(d.y+.03,.02)*8500.+uWind*uTime*4.)*1e-5; float n=texture(tNoise,vec2(w.x*.9+w.y*.35,w.y*3.1-w.x*.9)).r*.55+texture(tNoise,w*vec2(3.7,7.3)+.4).g*.3+texture(tNoise,w*vec2(11.,23.)).r*.15;
            float a=smoothstep(.55,.95,n)*uCirrus*smoothstep(.015,.2,d.y); float s=max(dot(d,uSunTrue),0.); vec3 L=uSunCol*(.045+.16*pow(s,6.)+.5*pow(s,60.))*smoothstep(-.06,.05,uSunTrue.y)+c*1.25; c=mix(c,L,a*.62);
          }
          float cs=dot(d,uSunTrue); if(cs>.9999&&d.y>-.012){ float r=acos(min(cs,1.))/.00466; if(r<1.04) c+=uSunE*170.*smoothstep(1.04,.96,r)*(.45+.55*sqrt(max(1.-r*r,0.))); }
          float cm=dot(d,uMoonDir); if(cm>.9998){ float r=acos(min(cm,1.))/.0056; if(r<1.){ vec3 X=normalize(cross(uMoonDir,vec3(0.,1.,0.))),Y=cross(X,uMoonDir); vec2 q=vec2(dot(d,X),dot(d,Y))/.0056; vec3 n=vec3(q,sqrt(max(1.-dot(q,q),0.))); vec3 l=vec3(dot(uSunTrue,X),dot(uSunTrue,Y),-dot(uSunTrue,uMoonDir)); float k=clamp(dot(n,normalize(l)),0.,1.); c+=vec3(1.,.96,.88)*(.7+.5*texture(tNoise,q*.16+.3).r-.45*smoothstep(.45,.7,texture(tNoise,q*.09+.62).g))*(k*.9+.02)*1.1*smoothstep(1.,.95,r); } }
          o=vec4(max(c,vec3(0.)),1.);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1000; this.mesh.name = 'sky';
  }
}
