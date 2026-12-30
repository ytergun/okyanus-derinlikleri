import * as THREE from 'three';

// Small background forage fish. A single draw call per school, with individual
// tail beats, turning waves and silver countershading in the vertex shader.
export function createShoals() {
  const positions: number[] = [], indices: number[] = [];
  const sections = [[-.48,.025],[-.36,.04],[-.18,.102],[.07,.132],[.22,.105],[.34,.028],[.36,0]];
  for (const [i,[x,r]] of sections.entries()) {
    for(let j=0;j<10;j++){
      const angle = j*Math.PI/5;
      positions.push(x,r*Math.sin(angle),r*.49*Math.cos(angle));
      if(i===0) continue;
      const a=(i-1)*10+j,b=(i-1)*10+(j+1)%10;
      indices.push(a,b,b+10,a,b+10,a+10);
    }
  }
  const fin = (a:number[],b:number[],c:number[])=>{
    const index=positions.length/3;
    positions.push(...a,...b,...c);
    indices.push(index,index+1,index+2);
  };
  for(const s of [-1,1]){
    fin([-.42,.02*s,0],[-.65,.16*s,0],[-.55,0,0]);
    fin([-.42,.02*s,0],[-.55,0,0],[-.42,-.02*s,0]);
    fin([.11,0,.05*s],[-.1,-.06,.17*s],[-.025,.025,.04*s]);
  }
  fin([.03,.095,0],[-.16,.192,0],[-.23,.078,0]);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const time={value:0};
  const material=new THREE.ShaderMaterial({
    uniforms:{time}, side:THREE.DoubleSide,
    vertexShader:`
      uniform float time;
      varying vec3 tint;
      void main(){
        float id=float(gl_InstanceID);
        vec3 p=position;
        float phase=id*2.39996;
        float bend=sin(time*8.+phase+p.x*6.);
        float turn=sin(time*.63+instanceMatrix[3].x*.22);
        p.z+=bend*pow(max(0.,-p.x),2.)*.4+turn*p.x*.55;
        vec4 q=instanceMatrix*vec4(p,1.);
        q.y+=.76*sin(time*.54+q.x*.19)+sin(phase+time)*.16;
        q.z+=turn*1.6;
        q.x+=sin(time*.36+q.z*.08)*3.;
        float flash=pow(max(0.,cos(phase+time*1.4+turn)),18.);
        tint=mix(vec3(.08,.23,.28),vec3(.006,.042,.076),smoothstep(-.1,.07,p.y));
        tint+=vec3(.23,.35,.41)*flash*(1.-abs(normal.y));
        gl_Position=projectionMatrix*modelViewMatrix*q;
      }
    `,
    fragmentShader:`
      varying vec3 tint;
      void main(){gl_FragColor=vec4(tint,1.);}
    `,
  });
  const group = new THREE.Group();
  const schools = [new THREE.InstancedMesh(geometry,material,180),new THREE.InstancedMesh(geometry,material,120)];
  const dummy=new THREE.Object3D();
  for(const [j,school] of schools.entries()) {
    for(let i=0;i<school.count;i++){
      const angle=i*2.39996;
      const radial=Math.sqrt((i+.5)/school.count);
      const x=radial*Math.cos(angle)*11;
      dummy.position.set(x,radial*Math.sin(angle)*2.32+Math.sin(x*.65),Math.sin(1.17*i)*3.5);
      dummy.scale.setScalar(.5+Math.sin(i*.95)*.23);
      dummy.rotation.set(.06*Math.cos(i),.25*Math.sin(i*1.34),.14*Math.cos(x));
      dummy.updateMatrix();
      school.setMatrixAt(i,dummy.matrix);
    }
    school.position.set(j?-6:6,j?-65:-30,-13);
    school.rotation.y=j?Math.PI:0;
    group.add(school);
  }
  return {group,update(t:number,cam:THREE.Vector3){
    time.value=t;
    for(const school of schools){
      const gap=Math.abs(cam.y-school.position.y);
      school.visible=gap<25;
      school.count=gap<13?school.instanceMatrix.count:Math.floor(school.instanceMatrix.count*.6);
    }
  }};
}
