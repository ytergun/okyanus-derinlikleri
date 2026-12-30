import * as THREE from 'three';

// One depth-aware pass. The ocean writes depth just like the opaque hull.
export class DiveOptics {
  private target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  private geometry = new THREE.PlaneGeometry(2,2);
  private size = new THREE.Vector2();
  private material: THREE.ShaderMaterial;

  constructor(private renderer: THREE.WebGLRenderer) {
    this.target = new THREE.WebGLRenderTarget(1,1,{
      type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthTexture: new THREE.DepthTexture(1,1),
    });
    this.material = new THREE.ShaderMaterial({
      depthTest:false, depthWrite:false,
      uniforms:{
        frame:{value:this.target.texture}, zMap:{value:this.target.depthTexture},
        screen:{value:this.size}, invProj:{value:new THREE.Matrix4()},
        eyeWorld:{value:new THREE.Matrix4()}, t:{value:0}, meters:{value:0},
        lamp:{value:new THREE.Vector2()}, range:{value:new THREE.Vector2()},
      },
      vertexShader: `
        varying vec2 st;
        void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
      `,
      fragmentShader: `
        uniform sampler2D frame,zMap;
        uniform mat4 invProj,eyeWorld;
        uniform vec2 screen,lamp,range;
        uniform float t,meters;
        varying vec2 st;
        float distanceAt(vec2 uv) {
          float z=texture2D(zMap,uv).x;
          return range.x*range.y/(range.y-z*(range.y-range.x));
        }
        vec3 source(vec2 uv) {return texture2D(frame,uv).rgb;}
        void main(){
          vec2 px=1./screen;
          float depth=distanceAt(st);
          vec3 ray=(invProj*vec4(st*2.-1.,1.,1.)).xyz;
          vec3 pos=ray*depth;
          vec3 world=(eyeWorld*vec4(pos,1.)).xyz;
          vec3 color=source(st);
          vec3 faceNormal=normalize(cross(dFdx(pos),dFdy(pos))+vec3(0.,0.,1.e-9));
          vec3 halo=vec3(0.), bleed=vec3(0.);
          float ao=0.;
          float defocus=smoothstep(27.,75.,depth)*smoothstep(0.,150.,meters);
          vec3 soft=vec3(0.);
          for(int i=0;i<8;i++){
            float a=float(i)*2.399963;
            vec2 dir=vec2(cos(a),sin(a));
            vec2 delta=dir*px*(2.+float(i)*1.75);
            vec3 sampleCol=source(st+delta);
            float dz=depth-distanceAt(st+delta);
            float nearWeight=1.-smoothstep(.15,2.,abs(dz));
            ao+=smoothstep(.06,.44,dz)*nearWeight;
            bleed+=nearWeight*sampleCol;
            halo+=max(sampleCol-vec3(.86),vec3(0.));
            soft+=source(st+px*dir*(.65+defocus*1.4));
          }
          color=mix(color,soft*.125,.18+.36*defocus);
          color=color*(1.-.058*ao)+bleed*.003+halo*.023;
          if(meters<0. && abs(world.y)<1.25 && depth<65. && screen.x>900.){
            // March reflected view rays against the depth buffer, reject other waves.
            vec3 normal=faceNormal;
            vec3 r=reflect(normalize(pos),normal);
            for(int j=1;j<=12;j++){
              vec3 q=pos+r*(.19*float(j)+.068*float(j*j));
              vec2 uv=.5-.5*q.xy/(q.z*vec2(invProj[0][0],invProj[1][1]));
              if(any(lessThan(uv,vec2(.0)))||any(greaterThan(uv,vec2(1.)))) break;
              float diff=-q.z-distanceAt(uv);
              if(diff>=0. && diff<1.4 && (eyeWorld*vec4(q,1.)).y>.65){
                color=mix(color,source(uv),.28*(1.-float(j)/13.)); break;
              }
            }
          }
          if(meters>0.){
            float above=exp(-meters*.012);
            vec2 focus=(st-.5-lamp*.5)*vec2(screen.x/screen.y,1.);
            float beam=exp(-dot(focus,focus)*9.);
            float scatter=1.-exp(-min(depth,80.)*.056);
            float shaft=st.x+.23*st.y+.025*sin(st.y*4.+t*.3);
            float light=pow(.5+.5*sin(shaft*38.+t*.34+sin(shaft*70.)),3.);
            // Integrate moving sun shafts through the water column up to the first hit.
            float volume=0.;
            if(meters<260.){
              vec3 path=mat3(eyeWorld)*ray*min(depth,48.);
              for(int i=0;i<6;i++){
                float u=(float(i)+.5)/6.;
                vec3 pt=eyeWorld[3].xyz+path*u;
                vec2 surface=pt.xz-pt.y*vec2(.31,-.24);
                float field=sin(surface.x*.54+t*.21+sin(surface.y*.24))+
                  cos(surface.y*.56-t*.27+sin(surface.x*.43));
                volume+=exp(-3.1*abs(field)-u*1.8);
              }
            }
            color+=vec3(.013,.084,.14)*above*scatter*(light*st.y+.66*volume);
            color+=vec3(.006,.022,.032)*beam*scatter*smoothstep(120.,900.,meters);
            if(depth<60. && meters<180.){
              vec2 p=world.xy*2.3+world.z*.45;
              p+=.52*sin(p.yx*1.63+t*.59)+.13*sin(p.yx*3.2-t*.26);
              float lace=sin(p.x+sin(p.y+t*.7))+cos(p.y+sin(p.x-t*.64));
              color*=1.+.36*exp(-abs(lace)*6.)*above;
            }
            color*=mix(vec3(1.),vec3(.78,.96,1.),scatter*.73);
            if(depth<95.){
              float lightReach=exp(-depth*.024)*smoothstep(500.,2500.,meters);
              color+=vec3(.003,.012,.021)*lightReach*(.45+max(0.,faceNormal.y));
            }
          }
          float falloff=dot(st-.5,st-.5);
          color*=1.-falloff*.47;
          gl_FragColor=vec4(max(vec3(0.),color),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.scene.add(new THREE.Mesh(this.geometry,this.material));
  }

  prepare(group: THREE.Group, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    // Compile for the same linear color space as the actual offscreen render.
    const previous = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.target);
    try {
      return this.renderer.compileAsync(group, camera, scene);
    } finally {
      this.renderer.setRenderTarget(previous);
    }
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time:number, depth:number, pointer:THREE.Vector2) {
    const r = this.renderer;
    r.getDrawingBufferSize(this.size);
    this.target.setSize(this.size.x,this.size.y);
    const u = this.material.uniforms;
    u.t.value=time;
    u.meters.value=depth;
    u.lamp.value.copy(pointer);
    u.range.value.set(camera.near,camera.far);
    u.invProj.value.copy(camera.projectionMatrixInverse);
    u.eyeWorld.value.copy(camera.matrixWorld);
    r.setRenderTarget(this.target);
    r.render(scene,camera);
    r.setRenderTarget(null);
    r.render(this.scene,this.camera);
  }

  dispose(){
    this.target.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
