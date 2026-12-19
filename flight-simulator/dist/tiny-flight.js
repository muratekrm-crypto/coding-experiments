/* Tiny Flight — bundled with three.js r186 (MIT). */
(()=>{var My=Object.defineProperty;var by=(i,t)=>{for(var e in t)My(i,e,{get:t[e],enumerable:!0})};var tn={};by(tn,{ACESFilmicToneMapping:()=>Ts,AddEquation:()=>Es,AddOperation:()=>Dm,AdditiveAnimationBlendMode:()=>Td,AdditiveBlending:()=>Tr,AgXToneMapping:()=>Wa,AlphaFormat:()=>wd,AlwaysCompare:()=>Zm,AlwaysDepth:()=>Vl,AlwaysStencilFunc:()=>Vm,AmbientLight:()=>Uc,AnimationAction:()=>qc,AnimationClip:()=>bs,AnimationLoader:()=>Tf,AnimationMixer:()=>zf,AnimationObjectGroup:()=>Of,AnimationUtils:()=>Ef,ArcCurve:()=>cc,ArrayCamera:()=>Vc,ArrowHelper:()=>ld,AttachedBindMode:()=>af,Audio:()=>Wc,AudioAnalyser:()=>Bf,AudioContext:()=>Oa,AudioListener:()=>Ff,AudioLoader:()=>Df,AxesHelper:()=>cd,BackSide:()=>Tn,BasicDepthPacking:()=>Hm,BasicShadowMap:()=>$x,BatchedMesh:()=>ic,BezierInterpolant:()=>Pc,Bone:()=>ya,BooleanKeyframeTrack:()=>wr,Box2:()=>Yc,Box3:()=>fn,Box3Helper:()=>od,BoxGeometry:()=>Xe,BoxHelper:()=>sd,BufferAttribute:()=>le,BufferGeometry:()=>Pt,BufferGeometryLoader:()=>Hc,ByteType:()=>yd,Cache:()=>rr,Camera:()=>po,CameraHelper:()=>rd,CanvasTexture:()=>En,CapsuleGeometry:()=>ro,CatmullRomCurve3:()=>oo,CineonToneMapping:()=>Ga,CircleGeometry:()=>qr,ClampToEdgeWrapping:()=>li,Clock:()=>qf,Color:()=>ot,ColorKeyframeTrack:()=>Da,ColorManagement:()=>me,Compatibility:()=>Dv,CompressedArrayTexture:()=>Mf,CompressedCubeTexture:()=>bf,CompressedTexture:()=>io,CompressedTextureLoader:()=>Af,ConeGeometry:()=>hi,ConstantAlphaFactor:()=>Im,ConstantColorFactor:()=>Rm,Controls:()=>ud,CubeCamera:()=>Gc,CubeDepthTexture:()=>oc,CubeReflectionMapping:()=>fr,CubeRefractionMapping:()=>Jr,CubeTexture:()=>xs,CubeTextureLoader:()=>Rf,CubeUVReflectionMapping:()=>_o,CubicBezierCurve:()=>Sa,CubicBezierCurve3:()=>hc,CubicInterpolant:()=>Ic,CullFaceBack:()=>pd,CullFaceFront:()=>fm,CullFaceFrontBack:()=>Yx,CullFaceNone:()=>um,Curve:()=>Mi,CurvePath:()=>fc,CustomBlending:()=>pm,CustomToneMapping:()=>Va,CylinderGeometry:()=>$e,Cylindrical:()=>$f,Data3DTexture:()=>js,DataArrayTexture:()=>Vr,DataTexture:()=>Un,DataTextureLoader:()=>Cf,DataUtils:()=>hf,DecrementStencilOp:()=>hv,DecrementWrapStencilOp:()=>fv,DefaultLoadingManager:()=>t0,DepthFormat:()=>sr,DepthStencilFormat:()=>jr,DepthTexture:()=>cr,DetachedBindMode:()=>Nm,DirectionalLight:()=>mo,DirectionalLightHelper:()=>id,DiscreteInterpolant:()=>Lc,DodecahedronGeometry:()=>ac,DoubleSide:()=>On,DstAlphaFactor:()=>Sm,DstColorFactor:()=>Em,DynamicCopyUsage:()=>Av,DynamicDrawUsage:()=>Mv,DynamicReadUsage:()=>wv,EdgesGeometry:()=>lc,EllipseCurve:()=>so,EqualCompare:()=>qm,EqualDepth:()=>Xl,EqualStencilFunc:()=>gv,EquirectangularReflectionMapping:()=>qa,EquirectangularRefractionMapping:()=>Ya,Euler:()=>bn,EventDispatcher:()=>yi,ExternalTexture:()=>ba,ExtrudeGeometry:()=>gc,FileLoader:()=>Vi,Float16BufferAttribute:()=>gf,Float32BufferAttribute:()=>ct,FloatType:()=>yn,Fog:()=>eo,FogExp2:()=>Jl,FramebufferTexture:()=>yf,FrontSide:()=>Kr,Frustum:()=>Sr,FrustumArray:()=>nc,GLBufferAttribute:()=>Wf,GLSL1:()=>Cv,GLSL3:()=>Ad,GreaterCompare:()=>Ym,GreaterDepth:()=>Yl,GreaterEqualCompare:()=>Dh,GreaterEqualDepth:()=>ql,GreaterEqualStencilFunc:()=>yv,GreaterStencilFunc:()=>vv,GridHelper:()=>ed,Group:()=>$n,HTMLTexture:()=>Sf,HalfFloatType:()=>ln,HemisphereLight:()=>uo,HemisphereLightHelper:()=>td,IcosahedronGeometry:()=>$r,ImageBitmapLoader:()=>Pf,ImageLoader:()=>Ss,ImageUtils:()=>Kl,IncrementStencilOp:()=>cv,IncrementWrapStencilOp:()=>uv,InstancedBufferAttribute:()=>ci,InstancedBufferGeometry:()=>kc,InstancedInterleavedBuffer:()=>Vf,InstancedMesh:()=>ar,Int16BufferAttribute:()=>pf,Int32BufferAttribute:()=>mf,Int8BufferAttribute:()=>uf,IntType:()=>Zc,InterleavedBuffer:()=>gs,InterleavedBufferAttribute:()=>Wr,Interpolant:()=>Zr,InterpolateBezier:()=>lf,InterpolateDiscrete:()=>ca,InterpolateLinear:()=>Zl,InterpolateSmooth:()=>Ul,InterpolationSamplingMode:()=>Pv,InterpolationSamplingType:()=>Lv,InvertStencilOp:()=>dv,KeepStencilOp:()=>Bl,KeyframeTrack:()=>ui,LOD:()=>Ql,LatheGeometry:()=>ys,Layers:()=>Qs,LessCompare:()=>Xm,LessDepth:()=>Wl,LessEqualCompare:()=>Ph,LessEqualDepth:()=>Ks,LessEqualStencilFunc:()=>xv,LessStencilFunc:()=>mv,Light:()=>ur,LightProbe:()=>Oc,LightShadow:()=>fo,Line:()=>lr,Line3:()=>Kf,LineBasicMaterial:()=>Dn,LineCurve:()=>wa,LineCurve3:()=>uc,LineDashedMaterial:()=>Cc,LineLoop:()=>rc,LineSegments:()=>Ii,LinearFilter:()=>be,LinearInterpolant:()=>Pa,LinearMipMapLinearFilter:()=>Qx,LinearMipMapNearestFilter:()=>jx,LinearMipmapLinearFilter:()=>Nn,LinearMipmapNearestFilter:()=>$a,LinearSRGBColorSpace:()=>Gr,LinearToneMapping:()=>ka,LinearTransfer:()=>ua,Loader:()=>Bn,LoaderUtils:()=>Ba,LoadingManager:()=>Fa,LoopOnce:()=>Fm,LoopPingPong:()=>Bm,LoopRepeat:()=>Um,MOUSE:()=>Xx,Material:()=>Sn,MaterialBlending:()=>Zx,MaterialLoader:()=>zc,MathUtils:()=>Rd,Matrix2:()=>Zf,Matrix3:()=>re,Matrix4:()=>Gt,MaxEquation:()=>vm,Mesh:()=>It,MeshBasicMaterial:()=>Pn,MeshDepthMaterial:()=>Ia,MeshDistanceMaterial:()=>La,MeshLambertMaterial:()=>Ac,MeshMatcapMaterial:()=>Rc,MeshNormalMaterial:()=>Tc,MeshPhongMaterial:()=>wc,MeshPhysicalMaterial:()=>hr,MeshStandardMaterial:()=>Ue,MeshToonMaterial:()=>Ec,MinEquation:()=>xm,MirroredRepeatWrapping:()=>la,MixOperation:()=>Pm,MultiplyBlending:()=>gd,MultiplyOperation:()=>za,NearestFilter:()=>Ke,NearestMipMapLinearFilter:()=>Jx,NearestMipMapNearestFilter:()=>Kx,NearestMipmapLinearFilter:()=>yo,NearestMipmapNearestFilter:()=>_d,NeutralToneMapping:()=>Xa,NeverCompare:()=>Wm,NeverDepth:()=>Gl,NeverStencilFunc:()=>pv,NoBlending:()=>Pi,NoColorSpace:()=>dn,NoNormalPacking:()=>rv,NoToneMapping:()=>Xi,NormalAnimationBlendMode:()=>Lh,NormalBlending:()=>vo,NormalGAPacking:()=>ov,NormalRGPacking:()=>sv,NotEqualCompare:()=>$m,NotEqualDepth:()=>$l,NotEqualStencilFunc:()=>_v,NumberKeyframeTrack:()=>co,Object3D:()=>Se,ObjectLoader:()=>Lf,ObjectSpaceNormalMap:()=>Gm,OctahedronGeometry:()=>Ca,OneFactor:()=>ym,OneMinusConstantAlphaFactor:()=>Lm,OneMinusConstantColorFactor:()=>Cm,OneMinusDstAlphaFactor:()=>wm,OneMinusDstColorFactor:()=>Tm,OneMinusSrcAlphaFactor:()=>vd,OneMinusSrcColorFactor:()=>bm,OrthographicCamera:()=>Wi,PCFShadowMap:()=>ws,PCFSoftShadowMap:()=>dm,PMREMGenerator:()=>Eo,Path:()=>vs,PerspectiveCamera:()=>on,Plane:()=>ki,PlaneGeometry:()=>Li,PlaneHelper:()=>ad,PointLight:()=>Fc,PointLightHelper:()=>Qf,Points:()=>no,PointsMaterial:()=>Ma,PolarGridHelper:()=>nd,PolyhedronGeometry:()=>Yr,PositionalAudio:()=>Uf,PropertyBinding:()=>Fe,PropertyMixer:()=>Xc,QuadraticBezierCurve:()=>Ea,QuadraticBezierCurve3:()=>Ta,Quaternion:()=>_e,QuaternionKeyframeTrack:()=>ho,QuaternionLinearInterpolant:()=>Dc,R11_EAC_Format:()=>lh,RED_GREEN_RGTC2_Format:()=>el,RED_RGTC1_Format:()=>Rh,REVISION:()=>hm,RG11_EAC_Format:()=>tl,RGBADepthPacking:()=>ev,RGBAFormat:()=>Mn,RGBAIntegerFormat:()=>th,RGBA_ASTC_10x10_Format:()=>bh,RGBA_ASTC_10x5_Format:()=>_h,RGBA_ASTC_10x6_Format:()=>yh,RGBA_ASTC_10x8_Format:()=>Mh,RGBA_ASTC_12x10_Format:()=>Sh,RGBA_ASTC_12x12_Format:()=>wh,RGBA_ASTC_4x4_Format:()=>uh,RGBA_ASTC_5x4_Format:()=>fh,RGBA_ASTC_5x5_Format:()=>dh,RGBA_ASTC_6x5_Format:()=>ph,RGBA_ASTC_6x6_Format:()=>mh,RGBA_ASTC_8x5_Format:()=>gh,RGBA_ASTC_8x6_Format:()=>xh,RGBA_ASTC_8x8_Format:()=>vh,RGBA_BPTC_Format:()=>Eh,RGBA_ETC2_EAC_Format:()=>ah,RGBA_PVRTC_2BPPV1_Format:()=>rh,RGBA_PVRTC_4BPPV1_Format:()=>ih,RGBA_S3TC_DXT1_Format:()=>Ja,RGBA_S3TC_DXT3_Format:()=>ja,RGBA_S3TC_DXT5_Format:()=>Qa,RGBDepthPacking:()=>nv,RGBFormat:()=>Ed,RGBIntegerFormat:()=>tv,RGB_BPTC_SIGNED_Format:()=>Th,RGB_BPTC_UNSIGNED_Format:()=>Ah,RGB_ETC1_Format:()=>sh,RGB_ETC2_Format:()=>oh,RGB_PVRTC_2BPPV1_Format:()=>nh,RGB_PVRTC_4BPPV1_Format:()=>eh,RGB_S3TC_DXT1_Format:()=>Ka,RGDepthPacking:()=>iv,RGFormat:()=>Qr,RGIntegerFormat:()=>Qc,RawShaderMaterial:()=>Ms,Ray:()=>Xr,Raycaster:()=>Xf,RectAreaLight:()=>Bc,RedFormat:()=>jc,RedIntegerFormat:()=>Za,ReinhardToneMapping:()=>Ha,RenderObjectRefreshType:()=>Nv,RenderTarget:()=>pa,RenderTarget3D:()=>kf,RepeatWrapping:()=>_n,ReplaceStencilOp:()=>lv,ReverseSubtractEquation:()=>gm,RingGeometry:()=>xc,SIGNED_R11_EAC_Format:()=>ch,SIGNED_RED_GREEN_RGTC2_Format:()=>Ih,SIGNED_RED_RGTC1_Format:()=>Ch,SIGNED_RG11_EAC_Format:()=>hh,SRGBColorSpace:()=>Pe,SRGBTransfer:()=>Te,Scene:()=>or,ShaderChunk:()=>jt,ShaderLib:()=>dr,ShaderMaterial:()=>Ae,ShadowMaterial:()=>Sc,Shape:()=>_s,ShapeGeometry:()=>vc,ShapePath:()=>hd,ShapeUtils:()=>Gi,ShortType:()=>Md,Skeleton:()=>ec,SkeletonHelper:()=>jf,SkinnedMesh:()=>tc,Source:()=>cf,Sphere:()=>vn,SphereGeometry:()=>Zn,Spherical:()=>Yf,SphericalHarmonics3:()=>Ua,SplineCurve:()=>Aa,SpotLight:()=>Nc,SpotLightHelper:()=>Jf,Sprite:()=>jl,SpriteMaterial:()=>_a,SrcAlphaFactor:()=>xd,SrcAlphaSaturateFactor:()=>Am,SrcColorFactor:()=>Mm,StaticCopyUsage:()=>Tv,StaticDrawUsage:()=>Nh,StaticReadUsage:()=>Sv,StereoCamera:()=>Nf,StreamCopyUsage:()=>Rv,StreamDrawUsage:()=>bv,StreamReadUsage:()=>Ev,StringKeyframeTrack:()=>Er,SubtractEquation:()=>mm,SubtractiveBlending:()=>md,TOUCH:()=>qx,TangentSpaceNormalMap:()=>Ar,TetrahedronGeometry:()=>_c,Texture:()=>an,TextureLoader:()=>If,TextureSource:()=>Hi,TextureUtils:()=>fd,Timer:()=>go,TimestampQuery:()=>Iv,TorusGeometry:()=>lo,TorusKnotGeometry:()=>yc,Triangle:()=>ir,TriangleFanDrawMode:()=>km,TriangleStripDrawMode:()=>zm,TrianglesDrawMode:()=>Om,TubeGeometry:()=>Mc,UVMapping:()=>$c,Uint16BufferAttribute:()=>xa,Uint32BufferAttribute:()=>va,Uint8BufferAttribute:()=>ff,Uint8ClampedBufferAttribute:()=>df,Uniform:()=>Hf,UniformsGroup:()=>Gf,UniformsLib:()=>Lt,UniformsUtils:()=>Rr,UnsignedByteType:()=>An,UnsignedInt101111Type:()=>Sd,UnsignedInt248Type:()=>bo,UnsignedInt5999Type:()=>bd,UnsignedIntType:()=>Di,UnsignedShort4444Type:()=>Kc,UnsignedShort5551Type:()=>Jc,UnsignedShortType:()=>Mo,VSMShadowMap:()=>xo,Vector2:()=>et,Vector3:()=>L,Vector4:()=>ye,VectorKeyframeTrack:()=>Na,VideoFrameTexture:()=>_f,VideoTexture:()=>sc,WebGL3DRenderTarget:()=>ga,WebGLArrayRenderTarget:()=>ma,WebGLCoordinateSystem:()=>_i,WebGLCubeRenderTarget:()=>Oh,WebGLRenderTarget:()=>ze,WebGLRenderer:()=>zh,WebGLUtils:()=>w_,WebGPUCoordinateSystem:()=>ps,WebXRController:()=>to,WireframeGeometry:()=>bc,WrapAroundEnding:()=>ha,ZeroCurvatureEnding:()=>fs,ZeroFactor:()=>_m,ZeroSlopeEnding:()=>ds,ZeroStencilOp:()=>av,createCanvasElement:()=>Km,error:()=>Kt,getConsoleFunction:()=>Bv,log:()=>da,setConsoleFunction:()=>Uv,warn:()=>Rt,warnOnce:()=>br});var hm="186",Xx={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2},qx={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},um=0,pd=1,fm=2,Yx=3,$x=0,ws=1,dm=2,xo=3,Kr=0,Tn=1,On=2,Pi=0,vo=1,Tr=2,md=3,gd=4,pm=5,Zx=6,Es=100,mm=101,gm=102,xm=103,vm=104,_m=200,ym=201,Mm=202,bm=203,xd=204,vd=205,Sm=206,wm=207,Em=208,Tm=209,Am=210,Rm=211,Cm=212,Im=213,Lm=214,Gl=0,Vl=1,Wl=2,Ks=3,Xl=4,ql=5,Yl=6,$l=7,za=0,Pm=1,Dm=2,Xi=0,ka=1,Ha=2,Ga=3,Ts=4,Va=5,Wa=6,Xa=7,af="attached",Nm="detached",$c=300,fr=301,Jr=302,qa=303,Ya=304,_o=306,_n=1e3,li=1001,la=1002,Ke=1003,_d=1004,Kx=1004,yo=1005,Jx=1005,be=1006,$a=1007,jx=1007,Nn=1008,Qx=1008,An=1009,yd=1010,Md=1011,Mo=1012,Zc=1013,Di=1014,yn=1015,ln=1016,Kc=1017,Jc=1018,bo=1020,bd=35902,Sd=35899,wd=1021,Ed=1022,Mn=1023,sr=1026,jr=1027,jc=1028,Za=1029,Qr=1030,Qc=1031,tv=1032,th=1033,Ka=33776,Ja=33777,ja=33778,Qa=33779,eh=35840,nh=35841,ih=35842,rh=35843,sh=36196,oh=37492,ah=37496,lh=37488,ch=37489,tl=37490,hh=37491,uh=37808,fh=37809,dh=37810,ph=37811,mh=37812,gh=37813,xh=37814,vh=37815,_h=37816,yh=37817,Mh=37818,bh=37819,Sh=37820,wh=37821,Eh=36492,Th=36494,Ah=36495,Rh=36283,Ch=36284,el=36285,Ih=36286,Fm=2200,Um=2201,Bm=2202,ca=2300,Zl=2301,Ul=2302,lf=2303,fs=2400,ds=2401,ha=2402,Lh=2500,Td=2501,Om=0,zm=1,km=2,Hm=3200,ev=3201,nv=3202,iv=3203,Ar=0,Gm=1,dn="",Pe="srgb",Gr="srgb-linear",ua="linear",Te="srgb",rv="",sv="rg",ov="ga",av=0,Bl=7680,lv=7681,cv=7682,hv=7683,uv=34055,fv=34056,dv=5386,pv=512,mv=513,gv=514,xv=515,vv=516,_v=517,yv=518,Vm=519,Wm=512,Xm=513,qm=514,Ph=515,Ym=516,$m=517,Dh=518,Zm=519,Nh=35044,Mv=35048,bv=35040,Sv=35045,wv=35049,Ev=35041,Tv=35046,Av=35050,Rv=35042,Cv="100",Ad="300 es",_i=2e3,ps=2001,Iv={COMPUTE:"compute",RENDER:"render"},Lv={PERSPECTIVE:"perspective",LINEAR:"linear",FLAT:"flat"},Pv={NORMAL:"normal",CENTROID:"centroid",SAMPLE:"sample",FIRST:"first",EITHER:"either"},Dv={TEXTURE_COMPARE:"depthTextureCompare"},Nv={NONE:0,SHARED:1,FULL:2};function Sy(i){for(let t=i.length-1;t>=0;--t)if(i[t]>=65535)return!0;return!1}var wy={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};function oa(i,t){return new wy[i](t)}function Fv(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}function fa(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Km(){let i=fa("canvas");return i.style.display="block",i}var Ng={},ms=null;function Uv(i){ms=i}function Bv(){return ms}function da(...i){let t="THREE."+i.shift();ms?ms("log",t,...i):console.log(t,...i)}function Ov(i){let t=i[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=i[1];e&&e.isStackTrace?i[0]+=" "+e.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function Rt(...i){i=Ov(i);let t="THREE."+i.shift();if(ms)ms("warn",t,...i);else{let e=i[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...i)}}function Kt(...i){i=Ov(i);let t="THREE."+i.shift();if(ms)ms("error",t,...i);else{let e=i[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...i)}}function br(...i){let t=i.join(" ");t in Ng||(Ng[t]=!0,Rt(...i))}function zv(i,t,e){return new Promise(function(n,r){function s(){switch(i.clientWaitSync(t,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:r();break;case i.TIMEOUT_EXPIRED:setTimeout(s,e);break;default:n()}}setTimeout(s,e)})}var kv={[Gl]:Vl,[Wl]:Yl,[Xl]:$l,[Ks]:ql,[Vl]:Gl,[Yl]:Wl,[$l]:Xl,[ql]:Ks},yi=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[t]===void 0&&(n[t]=[]),n[t].indexOf(e)===-1&&n[t].push(e)}hasEventListener(t,e){let n=this._listeners;return n===void 0?!1:n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){let n=this._listeners;if(n===void 0)return;let r=n[t];if(r!==void 0){let s=r.indexOf(e);s!==-1&&r.splice(s,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let n=e[t.type];if(n!==void 0){t.target=this;let r=n.slice(0);for(let s=0,o=r.length;s<o;s++)r[s].call(this,t);t.target=null}}},Xn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Fg=1234567,Zs=Math.PI/180,Js=180/Math.PI;function Ci(){let i=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Xn[i&255]+Xn[i>>8&255]+Xn[i>>16&255]+Xn[i>>24&255]+"-"+Xn[t&255]+Xn[t>>8&255]+"-"+Xn[t>>16&15|64]+Xn[t>>24&255]+"-"+Xn[e&63|128]+Xn[e>>8&255]+"-"+Xn[e>>16&255]+Xn[e>>24&255]+Xn[n&255]+Xn[n>>8&255]+Xn[n>>16&255]+Xn[n>>24&255]).toLowerCase()}function ne(i,t,e){return Math.max(t,Math.min(e,i))}function Jm(i,t){return(i%t+t)%t}function Ey(i,t,e,n,r){return n+(i-t)*(r-n)/(e-t)}function Ty(i,t,e){return i!==t?(e-i)/(t-i):0}function Ol(i,t,e){return(1-e)*i+e*t}function Ay(i,t,e,n){return Ol(i,t,1-Math.exp(-e*n))}function Ry(i,t=1){return t-Math.abs(Jm(i,t*2)-t)}function Cy(i,t,e){return i<=t?0:i>=e?1:(i=(i-t)/(e-t),i*i*(3-2*i))}function Iy(i,t,e){return i<=t?0:i>=e?1:(i=(i-t)/(e-t),i*i*i*(i*(i*6-15)+10))}function Ly(i,t){return i+Math.floor(Math.random()*(t-i+1))}function Py(i,t){return i+Math.random()*(t-i)}function Dy(i){return i*(.5-Math.random())}function Ny(i){i!==void 0&&(Fg=i);let t=Fg+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function Fy(i){return i*Zs}function Uy(i){return i*Js}function By(i){return i>0&&Number.isInteger(i)&&2**Math.round(Math.log2(i))===i}function Oy(i){return Math.pow(2,Math.ceil(Math.log(i)/Math.LN2))}function zy(i){return Math.pow(2,Math.floor(Math.log(i)/Math.LN2))}function ky(i,t,e,n,r){let s=Math.cos,o=Math.sin,a=s(e/2),l=o(e/2),c=s((t+n)/2),h=o((t+n)/2),u=s((t-n)/2),f=o((t-n)/2),d=s((n-t)/2),p=o((n-t)/2);switch(r){case"XYX":i.set(a*h,l*u,l*f,a*c);break;case"YZY":i.set(l*f,a*h,l*u,a*c);break;case"ZXZ":i.set(l*u,l*f,a*h,a*c);break;case"XZX":i.set(a*h,l*p,l*d,a*c);break;case"YXY":i.set(l*d,a*h,l*p,a*c);break;case"ZYZ":i.set(l*p,l*d,a*h,a*c);break;default:Rt("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+r)}}function ai(i,t){switch(t.constructor){case Float32Array:return i;case Uint32Array:return i/4294967295;case Uint16Array:return i/65535;case Uint8Array:case Uint8ClampedArray:return i/255;case Int32Array:return Math.max(i/2147483647,-1);case Int16Array:return Math.max(i/32767,-1);case Int8Array:return Math.max(i/127,-1);default:throw new Error("THREE.MathUtils: Invalid component type.")}}function ue(i,t){switch(t.constructor){case Float32Array:return i;case Uint32Array:return Math.round(i*4294967295);case Uint16Array:return Math.round(i*65535);case Uint8Array:case Uint8ClampedArray:return Math.round(i*255);case Int32Array:return Math.round(i*2147483647);case Int16Array:return Math.round(i*32767);case Int8Array:return Math.round(i*127);default:throw new Error("THREE.MathUtils: Invalid component type.")}}var Rd={DEG2RAD:Zs,RAD2DEG:Js,generateUUID:Ci,clamp:ne,euclideanModulo:Jm,mapLinear:Ey,inverseLerp:Ty,lerp:Ol,damp:Ay,pingpong:Ry,smoothstep:Cy,smootherstep:Iy,randInt:Ly,randFloat:Py,randFloatSpread:Dy,seededRandom:Ny,degToRad:Fy,radToDeg:Uy,isPowerOfTwo:By,ceilPowerOfTwo:Oy,floorPowerOfTwo:zy,setQuaternionFromProperEuler:ky,normalize:ue,denormalize:ai},i0=class i0{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,n=this.y,r=t.elements;return this.x=r[0]*e+r[3]*n+r[6],this.y=r[1]*e+r[4]*n+r[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=ne(this.x,t.x,e.x),this.y=ne(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=ne(this.x,t,e),this.y=ne(this.y,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ne(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(ne(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let n=Math.cos(e),r=Math.sin(e),s=this.x-t.x,o=this.y-t.y;return this.x=s*n-o*r+t.x,this.y=s*r+o*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};i0.prototype.isVector2=!0;var et=i0,_e=class{constructor(t=0,e=0,n=0,r=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=r}static slerpFlat(t,e,n,r,s,o,a){let l=n[r+0],c=n[r+1],h=n[r+2],u=n[r+3],f=s[o+0],d=s[o+1],p=s[o+2],v=s[o+3];if(u!==v||l!==f||c!==d||h!==p){let g=l*f+c*d+h*p+u*v;g<0&&(f=-f,d=-d,p=-p,v=-v,g=-g);let m=1-a;if(g<.9995){let w=Math.acos(g),M=Math.sin(w);m=Math.sin(m*w)/M,a=Math.sin(a*w)/M,l=l*m+f*a,c=c*m+d*a,h=h*m+p*a,u=u*m+v*a}else{l=l*m+f*a,c=c*m+d*a,h=h*m+p*a,u=u*m+v*a;let w=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=w,c*=w,h*=w,u*=w}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=u}static multiplyQuaternionsFlat(t,e,n,r,s,o){let a=n[r],l=n[r+1],c=n[r+2],h=n[r+3],u=s[o],f=s[o+1],d=s[o+2],p=s[o+3];return t[e]=a*p+h*u+l*d-c*f,t[e+1]=l*p+h*f+c*u-a*d,t[e+2]=c*p+h*d+a*f-l*u,t[e+3]=h*p-a*u-l*f-c*d,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,r){return this._x=t,this._y=e,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let n=t._x,r=t._y,s=t._z,o=t._order,a=Math.cos,l=Math.sin,c=a(n/2),h=a(r/2),u=a(s/2),f=l(n/2),d=l(r/2),p=l(s/2);switch(o){case"XYZ":this._x=f*h*u+c*d*p,this._y=c*d*u-f*h*p,this._z=c*h*p+f*d*u,this._w=c*h*u-f*d*p;break;case"YXZ":this._x=f*h*u+c*d*p,this._y=c*d*u-f*h*p,this._z=c*h*p-f*d*u,this._w=c*h*u+f*d*p;break;case"ZXY":this._x=f*h*u-c*d*p,this._y=c*d*u+f*h*p,this._z=c*h*p+f*d*u,this._w=c*h*u-f*d*p;break;case"ZYX":this._x=f*h*u-c*d*p,this._y=c*d*u+f*h*p,this._z=c*h*p-f*d*u,this._w=c*h*u+f*d*p;break;case"YZX":this._x=f*h*u+c*d*p,this._y=c*d*u+f*h*p,this._z=c*h*p-f*d*u,this._w=c*h*u-f*d*p;break;case"XZY":this._x=f*h*u-c*d*p,this._y=c*d*u-f*h*p,this._z=c*h*p+f*d*u,this._w=c*h*u+f*d*p;break;default:Rt("Quaternion: .setFromEuler() encountered an unknown order: "+o)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let n=e/2,r=Math.sin(n);return this._x=t.x*r,this._y=t.y*r,this._z=t.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,n=e[0],r=e[4],s=e[8],o=e[1],a=e[5],l=e[9],c=e[2],h=e[6],u=e[10],f=n+a+u;if(f>0){let d=.5/Math.sqrt(f+1);this._w=.25/d,this._x=(h-l)*d,this._y=(s-c)*d,this._z=(o-r)*d}else if(n>a&&n>u){let d=2*Math.sqrt(1+n-a-u);this._w=(h-l)/d,this._x=.25*d,this._y=(r+o)/d,this._z=(s+c)/d}else if(a>u){let d=2*Math.sqrt(1+a-n-u);this._w=(s-c)/d,this._x=(r+o)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+u-n-a);this._w=(o-r)/d,this._x=(s+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;return n<1e-8?(n=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=n):(this._x=0,this._y=-t.z,this._z=t.y,this._w=n)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(ne(this.dot(t),-1,1)))}rotateTowards(t,e){let n=this.angleTo(t);if(n===0)return this;let r=Math.min(1,e/n);return this.slerp(t,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let n=t._x,r=t._y,s=t._z,o=t._w,a=e._x,l=e._y,c=e._z,h=e._w;return this._x=n*h+o*a+r*c-s*l,this._y=r*h+o*l+s*a-n*c,this._z=s*h+o*c+n*l-r*a,this._w=o*h-n*a-r*l-s*c,this._onChangeCallback(),this}slerp(t,e){let n=t._x,r=t._y,s=t._z,o=t._w,a=this.dot(t);a<0&&(n=-n,r=-r,s=-s,o=-o,a=-a);let l=1-e;if(a<.9995){let c=Math.acos(a),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+n*e,this._y=this._y*l+r*e,this._z=this._z*l+s*e,this._w=this._w*l+o*e,this._onChangeCallback()}else this._x=this._x*l+n*e,this._y=this._y*l+r*e,this._z=this._z*l+s*e,this._w=this._w*l+o*e,this.normalize();return this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),s=Math.sqrt(n);return this.set(r*Math.sin(t),r*Math.cos(t),s*Math.sin(e),s*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},r0=class r0{constructor(t=0,e=0,n=0){this.x=t,this.y=e,this.z=n}set(t,e,n){return n===void 0&&(n=this.z),this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Ug.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Ug.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,n=this.y,r=this.z,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6]*r,this.y=s[1]*e+s[4]*n+s[7]*r,this.z=s[2]*e+s[5]*n+s[8]*r,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,n=this.y,r=this.z,s=t.elements,o=1/(s[3]*e+s[7]*n+s[11]*r+s[15]);return this.x=(s[0]*e+s[4]*n+s[8]*r+s[12])*o,this.y=(s[1]*e+s[5]*n+s[9]*r+s[13])*o,this.z=(s[2]*e+s[6]*n+s[10]*r+s[14])*o,this}applyQuaternion(t){let e=this.x,n=this.y,r=this.z,s=t.x,o=t.y,a=t.z,l=t.w,c=2*(o*r-a*n),h=2*(a*e-s*r),u=2*(s*n-o*e);return this.x=e+l*c+o*u-a*h,this.y=n+l*h+a*c-s*u,this.z=r+l*u+s*h-o*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,n=this.y,r=this.z,s=t.elements;return this.x=s[0]*e+s[4]*n+s[8]*r,this.y=s[1]*e+s[5]*n+s[9]*r,this.z=s[2]*e+s[6]*n+s[10]*r,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=ne(this.x,t.x,e.x),this.y=ne(this.y,t.y,e.y),this.z=ne(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=ne(this.x,t,e),this.y=ne(this.y,t,e),this.z=ne(this.z,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ne(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let n=t.x,r=t.y,s=t.z,o=e.x,a=e.y,l=e.z;return this.x=r*l-s*a,this.y=s*o-n*l,this.z=n*a-r*o,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return gp.copy(this).projectOnVector(t),this.sub(gp)}reflect(t){return this.sub(gp.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(ne(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y,r=this.z-t.z;return e*e+n*n+r*r}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){let r=Math.sin(e)*t;return this.x=r*Math.sin(n),this.y=Math.cos(e)*t,this.z=r*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),r=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=r,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,n=Math.sqrt(1-e*e);return this.x=n*Math.cos(t),this.y=e,this.z=n*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};r0.prototype.isVector3=!0;var L=r0,gp=new L,Ug=new _e,s0=class s0{constructor(t,e,n,r,s,o,a,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,n,r,s,o,a,l,c)}set(t,e,n,r,s,o,a,l,c){let h=this.elements;return h[0]=t,h[1]=r,h[2]=a,h[3]=e,h[4]=s,h[5]=l,h[6]=n,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,r=e.elements,s=this.elements,o=n[0],a=n[3],l=n[6],c=n[1],h=n[4],u=n[7],f=n[2],d=n[5],p=n[8],v=r[0],g=r[3],m=r[6],w=r[1],M=r[4],_=r[7],x=r[2],b=r[5],S=r[8];return s[0]=o*v+a*w+l*x,s[3]=o*g+a*M+l*b,s[6]=o*m+a*_+l*S,s[1]=c*v+h*w+u*x,s[4]=c*g+h*M+u*b,s[7]=c*m+h*_+u*S,s[2]=f*v+d*w+p*x,s[5]=f*g+d*M+p*b,s[8]=f*m+d*_+p*S,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[1],r=t[2],s=t[3],o=t[4],a=t[5],l=t[6],c=t[7],h=t[8];return e*o*h-e*a*c-n*s*h+n*a*l+r*s*c-r*o*l}invert(){let t=this.elements,e=t[0],n=t[1],r=t[2],s=t[3],o=t[4],a=t[5],l=t[6],c=t[7],h=t[8],u=h*o-a*c,f=a*l-h*s,d=c*s-o*l,p=e*u+n*f+r*d;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let v=1/p;return t[0]=u*v,t[1]=(r*c-h*n)*v,t[2]=(a*n-r*o)*v,t[3]=f*v,t[4]=(h*e-r*l)*v,t[5]=(r*s-a*e)*v,t[6]=d*v,t[7]=(n*l-c*e)*v,t[8]=(o*e-n*s)*v,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,r,s,o,a){let l=Math.cos(s),c=Math.sin(s);return this.set(n*l,n*c,-n*(l*o+c*a)+o+t,-r*c,r*l,-r*(-c*o+l*a)+a+e,0,0,1),this}scale(t,e){return br("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(xp.makeScale(t,e)),this}rotate(t){return br("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(xp.makeRotation(-t)),this}translate(t,e){return br("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(xp.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,n=t.elements;for(let r=0;r<9;r++)if(e[r]!==n[r])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}};s0.prototype.isMatrix3=!0;var re=s0,xp=new re,Bg=new re().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Og=new re().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Hy(){let i={enabled:!0,workingColorSpace:Gr,spaces:{},convert:function(r,s,o){return this.enabled===!1||s===o||!s||!o||(this.spaces[s].transfer===Te&&(r.r=Hr(r.r),r.g=Hr(r.g),r.b=Hr(r.b)),this.spaces[s].primaries!==this.spaces[o].primaries&&(r.applyMatrix3(this.spaces[s].toXYZ),r.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===Te&&(r.r=aa(r.r),r.g=aa(r.g),r.b=aa(r.b))),r},workingToColorSpace:function(r,s){return this.convert(r,this.workingColorSpace,s)},colorSpaceToWorking:function(r,s){return this.convert(r,s,this.workingColorSpace)},getPrimaries:function(r){return this.spaces[r].primaries},getTransfer:function(r){return r===dn?ua:this.spaces[r].transfer},getToneMappingMode:function(r){return this.spaces[r].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(r,s=this.workingColorSpace){return r.fromArray(this.spaces[s].luminanceCoefficients)},define:function(r){Object.assign(this.spaces,r)},_getMatrix:function(r,s,o){return r.copy(this.spaces[s].toXYZ).multiply(this.spaces[o].fromXYZ)},_getDrawingBufferColorSpace:function(r){return this.spaces[r].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(r=this.workingColorSpace){return this.spaces[r].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(r,s){return br("ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),i.workingToColorSpace(r,s)},toWorkingColorSpace:function(r,s){return br("ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),i.colorSpaceToWorking(r,s)}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[Gr]:{primaries:t,whitePoint:n,transfer:ua,toXYZ:Bg,fromXYZ:Og,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:Pe},outputColorSpaceConfig:{drawingBufferColorSpace:Pe}},[Pe]:{primaries:t,whitePoint:n,transfer:Te,toXYZ:Bg,fromXYZ:Og,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:Pe}}}),i}var me=Hy();function Hr(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function aa(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var ko,Kl=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let n;if(t instanceof HTMLCanvasElement)n=t;else{ko===void 0&&(ko=fa("canvas")),ko.width=t.width,ko.height=t.height;let r=ko.getContext("2d");t instanceof ImageData?r.putImageData(t,0,0):r.drawImage(t,0,0,t.width,t.height),n=ko}return n.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=fa("canvas");e.width=t.width,e.height=t.height;let n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);let r=n.getImageData(0,0,t.width,t.height),s=r.data;for(let o=0;o<s.length;o++)s[o]=Hr(s[o]/255)*255;return n.putImageData(r,0,0),e}else if(t.data){let e=t.data.slice(0);for(let n=0;n<e.length;n++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[n]=Math.floor(Hr(e[n]/255)*255):e[n]=Hr(e[n]);return{data:e,width:t.width,height:t.height}}else return Rt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Gy=0,Hi=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Gy++}),this.uuid=Ci(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width,e.height,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let n={uuid:this.uuid,url:""},r=this.data;if(r!==null){let s;if(Array.isArray(r)){s=[];for(let o=0,a=r.length;o<a;o++)r[o].isDataTexture?s.push(vp(r[o].image)):s.push(vp(r[o]))}else s=vp(r);n.url=s}return e||(t.images[this.uuid]=n),n}};function vp(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?Kl.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(Rt("Texture: Unable to serialize Texture."),{})}var cf=class extends Hi{constructor(t=null){br('Source: "Source" has been renamed to "TextureSource". Please update your code to use "THREE.TextureSource" instead.'),super(t),this.isSource=!0}},Vy=0,_p=new L,an=class i extends yi{constructor(t=i.DEFAULT_IMAGE,e=i.DEFAULT_MAPPING,n=li,r=li,s=be,o=Nn,a=Mn,l=An,c=i.DEFAULT_ANISOTROPY,h=dn){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Vy++}),this.uuid=Ci(),this.name="",this.source=new Hi(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=r,this.magFilter=s,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new et(0,0),this.repeat=new et(1,1),this.center=new et(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new re,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.normalized=!1}get width(){return this.source.getSize(_p).x}get height(){return this.source.getSize(_p).y}get depth(){return this.source.getSize(_p).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let n=t[e];if(n===void 0){Rt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let r=this[e];if(r===void 0){Rt(`Texture.setValues(): property '${e}' does not exist.`);continue}r&&n&&r.isVector2&&n.isVector2||r&&n&&r.isVector3&&n.isVector3||r&&n&&r.isMatrix3&&n.isMatrix3?r.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),e||(t.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==$c)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case _n:t.x=t.x-Math.floor(t.x);break;case li:t.x=t.x<0?0:1;break;case la:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case _n:t.y=t.y-Math.floor(t.y);break;case li:t.y=t.y<0?0:1;break;case la:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};an.DEFAULT_IMAGE=null;an.DEFAULT_MAPPING=$c;an.DEFAULT_ANISOTROPY=1;var o0=class o0{constructor(t=0,e=0,n=0,r=1){this.x=t,this.y=e,this.z=n,this.w=r}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,r){return this.x=t,this.y=e,this.z=n,this.w=r,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,n=this.y,r=this.z,s=this.w,o=t.elements;return this.x=o[0]*e+o[4]*n+o[8]*r+o[12]*s,this.y=o[1]*e+o[5]*n+o[9]*r+o[13]*s,this.z=o[2]*e+o[6]*n+o[10]*r+o[14]*s,this.w=o[3]*e+o[7]*n+o[11]*r+o[15]*s,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);let e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,n,r,s,l=t.elements,c=l[0],h=l[4],u=l[8],f=l[1],d=l[5],p=l[9],v=l[2],g=l[6],m=l[10];if(Math.abs(h-f)<.01&&Math.abs(u-v)<.01&&Math.abs(p-g)<.01){if(Math.abs(h+f)<.1&&Math.abs(u+v)<.1&&Math.abs(p+g)<.1&&Math.abs(c+d+m-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let M=(c+1)/2,_=(d+1)/2,x=(m+1)/2,b=(h+f)/4,S=(u+v)/4,y=(p+g)/4;return M>_&&M>x?M<.01?(n=0,r=.707106781,s=.707106781):(n=Math.sqrt(M),r=b/n,s=S/n):_>x?_<.01?(n=.707106781,r=0,s=.707106781):(r=Math.sqrt(_),n=b/r,s=y/r):x<.01?(n=.707106781,r=.707106781,s=0):(s=Math.sqrt(x),n=S/s,r=y/s),this.set(n,r,s,e),this}let w=Math.sqrt((g-p)*(g-p)+(u-v)*(u-v)+(f-h)*(f-h));return Math.abs(w)<.001&&(w=1),this.x=(g-p)/w,this.y=(u-v)/w,this.z=(f-h)/w,this.w=Math.acos((c+d+m-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=ne(this.x,t.x,e.x),this.y=ne(this.y,t.y,e.y),this.z=ne(this.z,t.z,e.z),this.w=ne(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=ne(this.x,t,e),this.y=ne(this.y,t,e),this.z=ne(this.z,t,e),this.w=ne(this.w,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ne(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};o0.prototype.isVector4=!0;var ye=o0,pa=class extends yi{constructor(t=1,e=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:be,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=n.depth,this.scissor=new ye(0,0,t,e),this.scissorTest=!1,this.viewport=new ye(0,0,t,e),this.textures=[];let r={width:t,height:e,depth:n.depth},s=new an(r),o=n.count;for(let a=0;a<o;a++)this.textures[a]=s.clone(),this.textures[a].isRenderTargetTexture=!0,this.textures[a].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:be,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,n=1){if(this.width!==t||this.height!==e||this.depth!==n){this.width=t,this.height=e,this.depth=n;for(let r=0,s=this.textures.length;r<s;r++)this.textures[r].image.width=t,this.textures[r].image.height=e,this.textures[r].image.depth=n,this.textures[r].isData3DTexture!==!0&&(this.textures[r].isArrayTexture=this.textures[r].image.depth>1);this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,n=t.textures.length;e<n;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let r=Object.assign({},t.textures[e].image);this.textures[e].source=new Hi(r)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},ze=class extends pa{constructor(t=1,e=1,n={}){super(t,e,n),this.isWebGLRenderTarget=!0}},Vr=class extends an{constructor(t=null,e=1,n=1,r=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:r},this.magFilter=Ke,this.minFilter=Ke,this.wrapR=li,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}},ma=class extends ze{constructor(t=1,e=1,n=1,r={}){super(t,e,r),this.isWebGLArrayRenderTarget=!0,this.depth=n,this.texture=new Vr(null,t,e,n),this._setTextureOptions(r),this.texture.isRenderTargetTexture=!0}},js=class extends an{constructor(t=null,e=1,n=1,r=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:r},this.magFilter=Ke,this.minFilter=Ke,this.wrapR=li,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}},ga=class extends ze{constructor(t=1,e=1,n=1,r={}){super(t,e,r),this.isWebGL3DRenderTarget=!0,this.depth=n,this.texture=new js(null,t,e,n),this._setTextureOptions(r),this.texture.isRenderTargetTexture=!0}},dd=class dd{constructor(t,e,n,r,s,o,a,l,c,h,u,f,d,p,v,g){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,n,r,s,o,a,l,c,h,u,f,d,p,v,g)}set(t,e,n,r,s,o,a,l,c,h,u,f,d,p,v,g){let m=this.elements;return m[0]=t,m[4]=e,m[8]=n,m[12]=r,m[1]=s,m[5]=o,m[9]=a,m[13]=l,m[2]=c,m[6]=h,m[10]=u,m[14]=f,m[3]=d,m[7]=p,m[11]=v,m[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new dd().fromArray(this.elements)}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){let e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),n.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,n=t.elements,r=1/Ho.setFromMatrixColumn(t,0).length(),s=1/Ho.setFromMatrixColumn(t,1).length(),o=1/Ho.setFromMatrixColumn(t,2).length();return e[0]=n[0]*r,e[1]=n[1]*r,e[2]=n[2]*r,e[3]=0,e[4]=n[4]*s,e[5]=n[5]*s,e[6]=n[6]*s,e[7]=0,e[8]=n[8]*o,e[9]=n[9]*o,e[10]=n[10]*o,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,n=t.x,r=t.y,s=t.z,o=Math.cos(n),a=Math.sin(n),l=Math.cos(r),c=Math.sin(r),h=Math.cos(s),u=Math.sin(s);if(t.order==="XYZ"){let f=o*h,d=o*u,p=a*h,v=a*u;e[0]=l*h,e[4]=-l*u,e[8]=c,e[1]=d+p*c,e[5]=f-v*c,e[9]=-a*l,e[2]=v-f*c,e[6]=p+d*c,e[10]=o*l}else if(t.order==="YXZ"){let f=l*h,d=l*u,p=c*h,v=c*u;e[0]=f+v*a,e[4]=p*a-d,e[8]=o*c,e[1]=o*u,e[5]=o*h,e[9]=-a,e[2]=d*a-p,e[6]=v+f*a,e[10]=o*l}else if(t.order==="ZXY"){let f=l*h,d=l*u,p=c*h,v=c*u;e[0]=f-v*a,e[4]=-o*u,e[8]=p+d*a,e[1]=d+p*a,e[5]=o*h,e[9]=v-f*a,e[2]=-o*c,e[6]=a,e[10]=o*l}else if(t.order==="ZYX"){let f=o*h,d=o*u,p=a*h,v=a*u;e[0]=l*h,e[4]=p*c-d,e[8]=f*c+v,e[1]=l*u,e[5]=v*c+f,e[9]=d*c-p,e[2]=-c,e[6]=a*l,e[10]=o*l}else if(t.order==="YZX"){let f=o*l,d=o*c,p=a*l,v=a*c;e[0]=l*h,e[4]=v-f*u,e[8]=p*u+d,e[1]=u,e[5]=o*h,e[9]=-a*h,e[2]=-c*h,e[6]=d*u+p,e[10]=f-v*u}else if(t.order==="XZY"){let f=o*l,d=o*c,p=a*l,v=a*c;e[0]=l*h,e[4]=-u,e[8]=c*h,e[1]=f*u+v,e[5]=o*h,e[9]=d*u-p,e[2]=p*u-d,e[6]=a*h,e[10]=v*u+f}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Wy,t,Xy)}lookAt(t,e,n){let r=this.elements;return Ai.subVectors(t,e),Ai.lengthSq()===0&&(Ai.z=1),Ai.normalize(),os.crossVectors(n,Ai),os.lengthSq()===0&&(Math.abs(n.z)===1?Ai.x+=1e-4:Ai.z+=1e-4,Ai.normalize(),os.crossVectors(n,Ai)),os.normalize(),xu.crossVectors(Ai,os),r[0]=os.x,r[4]=xu.x,r[8]=Ai.x,r[1]=os.y,r[5]=xu.y,r[9]=Ai.y,r[2]=os.z,r[6]=xu.z,r[10]=Ai.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,r=e.elements,s=this.elements,o=n[0],a=n[4],l=n[8],c=n[12],h=n[1],u=n[5],f=n[9],d=n[13],p=n[2],v=n[6],g=n[10],m=n[14],w=n[3],M=n[7],_=n[11],x=n[15],b=r[0],S=r[4],y=r[8],T=r[12],A=r[1],P=r[5],N=r[9],U=r[13],D=r[2],O=r[6],q=r[10],W=r[14],tt=r[3],Z=r[7],at=r[11],lt=r[15];return s[0]=o*b+a*A+l*D+c*tt,s[4]=o*S+a*P+l*O+c*Z,s[8]=o*y+a*N+l*q+c*at,s[12]=o*T+a*U+l*W+c*lt,s[1]=h*b+u*A+f*D+d*tt,s[5]=h*S+u*P+f*O+d*Z,s[9]=h*y+u*N+f*q+d*at,s[13]=h*T+u*U+f*W+d*lt,s[2]=p*b+v*A+g*D+m*tt,s[6]=p*S+v*P+g*O+m*Z,s[10]=p*y+v*N+g*q+m*at,s[14]=p*T+v*U+g*W+m*lt,s[3]=w*b+M*A+_*D+x*tt,s[7]=w*S+M*P+_*O+x*Z,s[11]=w*y+M*N+_*q+x*at,s[15]=w*T+M*U+_*W+x*lt,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[4],r=t[8],s=t[12],o=t[1],a=t[5],l=t[9],c=t[13],h=t[2],u=t[6],f=t[10],d=t[14],p=t[3],v=t[7],g=t[11],m=t[15],w=l*d-c*f,M=a*d-c*u,_=a*f-l*u,x=o*d-c*h,b=o*f-l*h,S=o*u-a*h;return e*(v*w-g*M+m*_)-n*(p*w-g*x+m*b)+r*(p*M-v*x+m*S)-s*(p*_-v*b+g*S)}determinantAffine(){let t=this.elements,e=t[0],n=t[4],r=t[8],s=t[1],o=t[5],a=t[9],l=t[2],c=t[6],h=t[10];return e*(o*h-a*c)-n*(s*h-a*l)+r*(s*c-o*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){let r=this.elements;return t.isVector3?(r[12]=t.x,r[13]=t.y,r[14]=t.z):(r[12]=t,r[13]=e,r[14]=n),this}invert(){let t=this.elements,e=t[0],n=t[1],r=t[2],s=t[3],o=t[4],a=t[5],l=t[6],c=t[7],h=t[8],u=t[9],f=t[10],d=t[11],p=t[12],v=t[13],g=t[14],m=t[15],w=e*a-n*o,M=e*l-r*o,_=e*c-s*o,x=n*l-r*a,b=n*c-s*a,S=r*c-s*l,y=h*v-u*p,T=h*g-f*p,A=h*m-d*p,P=u*g-f*v,N=u*m-d*v,U=f*m-d*g,D=w*U-M*N+_*P+x*A-b*T+S*y;if(D===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let O=1/D;return t[0]=(a*U-l*N+c*P)*O,t[1]=(r*N-n*U-s*P)*O,t[2]=(v*S-g*b+m*x)*O,t[3]=(f*b-u*S-d*x)*O,t[4]=(l*A-o*U-c*T)*O,t[5]=(e*U-r*A+s*T)*O,t[6]=(g*_-p*S-m*M)*O,t[7]=(h*S-f*_+d*M)*O,t[8]=(o*N-a*A+c*y)*O,t[9]=(n*A-e*N-s*y)*O,t[10]=(p*b-v*_+m*w)*O,t[11]=(u*_-h*b-d*w)*O,t[12]=(a*T-o*P-l*y)*O,t[13]=(e*P-n*T+r*y)*O,t[14]=(v*M-p*x-g*w)*O,t[15]=(h*x-u*M+f*w)*O,this}scale(t){let e=this.elements,n=t.x,r=t.y,s=t.z;return e[0]*=n,e[4]*=r,e[8]*=s,e[1]*=n,e[5]*=r,e[9]*=s,e[2]*=n,e[6]*=r,e[10]*=s,e[3]*=n,e[7]*=r,e[11]*=s,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],r=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,r))}makeTranslation(t,e,n){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let n=Math.cos(e),r=Math.sin(e),s=1-n,o=t.x,a=t.y,l=t.z,c=s*o,h=s*a;return this.set(c*o+n,c*a-r*l,c*l+r*a,0,c*a+r*l,h*a+n,h*l-r*o,0,c*l-r*a,h*l+r*o,s*l*l+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,r,s,o){return this.set(1,n,s,0,t,1,o,0,e,r,1,0,0,0,0,1),this}compose(t,e,n){let r=this.elements,s=e._x,o=e._y,a=e._z,l=e._w,c=s+s,h=o+o,u=a+a,f=s*c,d=s*h,p=s*u,v=o*h,g=o*u,m=a*u,w=l*c,M=l*h,_=l*u,x=n.x,b=n.y,S=n.z;return r[0]=(1-(v+m))*x,r[1]=(d+_)*x,r[2]=(p-M)*x,r[3]=0,r[4]=(d-_)*b,r[5]=(1-(f+m))*b,r[6]=(g+w)*b,r[7]=0,r[8]=(p+M)*S,r[9]=(g-w)*S,r[10]=(1-(f+v))*S,r[11]=0,r[12]=t.x,r[13]=t.y,r[14]=t.z,r[15]=1,this}decompose(t,e,n){let r=this.elements;t.x=r[12],t.y=r[13],t.z=r[14];let s=this.determinantAffine();if(s===0)return n.set(1,1,1),e.identity(),this;let o=Ho.set(r[0],r[1],r[2]).length(),a=Ho.set(r[4],r[5],r[6]).length(),l=Ho.set(r[8],r[9],r[10]).length();s<0&&(o=-o),Qi.copy(this);let c=1/o,h=1/a,u=1/l;return Qi.elements[0]*=c,Qi.elements[1]*=c,Qi.elements[2]*=c,Qi.elements[4]*=h,Qi.elements[5]*=h,Qi.elements[6]*=h,Qi.elements[8]*=u,Qi.elements[9]*=u,Qi.elements[10]*=u,e.setFromRotationMatrix(Qi),n.x=o,n.y=a,n.z=l,this}makePerspective(t,e,n,r,s,o,a=_i,l=!1){let c=this.elements,h=2*s/(e-t),u=2*s/(n-r),f=(e+t)/(e-t),d=(n+r)/(n-r),p,v;if(l)p=s/(o-s),v=o*s/(o-s);else if(a===_i)p=-(o+s)/(o-s),v=-2*o*s/(o-s);else if(a===ps)p=-o/(o-s),v=-o*s/(o-s);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=f,c[12]=0,c[1]=0,c[5]=u,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=v,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,n,r,s,o,a=_i,l=!1){let c=this.elements,h=2/(e-t),u=2/(n-r),f=-(e+t)/(e-t),d=-(n+r)/(n-r),p,v;if(l)p=1/(o-s),v=o/(o-s);else if(a===_i)p=-2/(o-s),v=-(o+s)/(o-s);else if(a===ps)p=-1/(o-s),v=-s/(o-s);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=0,c[12]=f,c[1]=0,c[5]=u,c[9]=0,c[13]=d,c[2]=0,c[6]=0,c[10]=p,c[14]=v,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,n=t.elements;for(let r=0;r<16;r++)if(e[r]!==n[r])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}};dd.prototype.isMatrix4=!0;var Gt=dd,Ho=new L,Qi=new Gt,Wy=new L(0,0,0),Xy=new L(1,1,1),os=new L,xu=new L,Ai=new L,zg=new Gt,kg=new _e,bn=class i{constructor(t=0,e=0,n=0,r=i.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=r}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,r=this._order){return this._x=t,this._y=e,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){let r=t.elements,s=r[0],o=r[4],a=r[8],l=r[1],c=r[5],h=r[9],u=r[2],f=r[6],d=r[10];switch(e){case"XYZ":this._y=Math.asin(ne(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-o,s)):(this._x=Math.atan2(f,c),this._z=0);break;case"YXZ":this._x=Math.asin(-ne(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,s),this._z=0);break;case"ZXY":this._x=Math.asin(ne(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-u,d),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,s));break;case"ZYX":this._y=Math.asin(-ne(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(f,d),this._z=Math.atan2(l,s)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(ne(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,s)):(this._x=0,this._y=Math.atan2(a,d));break;case"XZY":this._z=Math.asin(-ne(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(f,c),this._y=Math.atan2(a,s)):(this._x=Math.atan2(-h,d),this._y=0);break;default:Rt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,n===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,n){return zg.makeRotationFromQuaternion(t),this.setFromRotationMatrix(zg,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return kg.setFromEuler(this),this.setFromQuaternion(kg,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};bn.DEFAULT_ORDER="XYZ";var Qs=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},qy=0,Hg=new L,Go=new _e,Nr=new Gt,vu=new L,bl=new L,Yy=new L,$y=new _e,Gg=new L(1,0,0),Vg=new L(0,1,0),Wg=new L(0,0,1),Xg={type:"added"},Zy={type:"removed"},Vo={type:"childadded",child:null},yp={type:"childremoved",child:null},Se=class i extends yi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:qy++}),this.uuid=Ci(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let t=new L,e=new bn,n=new _e,r=new L(1,1,1);function s(){n.setFromEuler(e,!1)}function o(){e.setFromQuaternion(n,void 0,!1)}e._onChange(s),n._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:r},modelViewMatrix:{value:new Gt},normalMatrix:{value:new re}}),this.matrix=new Gt,this.matrixWorld=new Gt,this.matrixAutoUpdate=i.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Qs,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Go.setFromAxisAngle(t,e),this.quaternion.multiply(Go),this}rotateOnWorldAxis(t,e){return Go.setFromAxisAngle(t,e),this.quaternion.premultiply(Go),this}rotateX(t){return this.rotateOnAxis(Gg,t)}rotateY(t){return this.rotateOnAxis(Vg,t)}rotateZ(t){return this.rotateOnAxis(Wg,t)}translateOnAxis(t,e){return Hg.copy(t).applyQuaternion(this.quaternion),this.position.add(Hg.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(Gg,t)}translateY(t){return this.translateOnAxis(Vg,t)}translateZ(t){return this.translateOnAxis(Wg,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Nr.copy(this.matrixWorld).invert())}lookAt(t,e,n){t.isVector3?vu.copy(t):vu.set(t,e,n);let r=this.parent;this.updateWorldMatrix(!0,!1),bl.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Nr.lookAt(bl,vu,this.up):Nr.lookAt(vu,bl,this.up),this.quaternion.setFromRotationMatrix(Nr),r&&(Nr.extractRotation(r.matrixWorld),Go.setFromRotationMatrix(Nr),this.quaternion.premultiply(Go.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(Kt("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(Xg),Vo.child=t,this.dispatchEvent(Vo),Vo.child=null):Kt("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Zy),yp.child=t,this.dispatchEvent(yp),yp.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Nr.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Nr.multiply(t.parent.matrixWorld)),t.applyMatrix4(Nr),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(Xg),Vo.child=t,this.dispatchEvent(Vo),Vo.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,r=this.children.length;n<r;n++){let o=this.children[n].getObjectByProperty(t,e);if(o!==void 0)return o}}getObjectsByProperty(t,e,n=[]){this[t]===e&&n.push(this);let r=this.children;for(let s=0,o=r.length;s<o;s++)r[s].getObjectsByProperty(t,e,n);return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(bl,t,Yy),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(bl,$y,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){}traverse(t){t(this);let e=this.children;for(let n=0,r=e.length;n<r;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let n=0,r=e.length;n<r;n++)e[n].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,n=t.y,r=t.z,s=this.matrix.elements;s[12]+=e-s[0]*e-s[4]*n-s[8]*r,s[13]+=n-s[1]*e-s[5]*n-s[9]*r,s[14]+=r-s[2]*e-s[6]*n-s[10]*r}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let n=0,r=e.length;n<r;n++)e[n].updateMatrixWorld(t)}updateWorldMatrix(t,e,n=!1){let r=this.parent;if(t===!0&&r!==null&&r.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),e===!0){let s=this.children;for(let o=0,a=s.length;o<a;o++)s[o].updateWorldMatrix(!1,!0,n)}}toJSON(t){let e=t===void 0||typeof t=="string",n={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let r={};r.uuid=this.uuid,r.type=this.type,r.name=this.name,r.castShadow=this.castShadow,r.receiveShadow=this.receiveShadow,r.visible=this.visible,r.frustumCulled=this.frustumCulled,r.renderOrder=this.renderOrder,r.static=this.static,r.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.pivot!==null&&(r.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(r.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(r.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(r.type="InstancedMesh",r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type="BatchedMesh",r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(a=>({...a})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(t),r.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON()));function s(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=s(t.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];s(t.shapes,u)}else s(t.shapes,l)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(t.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(s(t.materials,this.material[l]));r.material=a}else r.material=s(t.materials,this.material);if(this.children.length>0){r.children=[];for(let a=0;a<this.children.length;a++)r.children.push(this.children[a].toJSON(t).object)}if(this.animations.length>0){r.animations=[];for(let a=0;a<this.animations.length;a++){let l=this.animations[a];r.animations.push(s(t.animations,l))}}if(e){let a=o(t.geometries),l=o(t.materials),c=o(t.textures),h=o(t.images),u=o(t.shapes),f=o(t.skeletons),d=o(t.animations),p=o(t.nodes);a.length>0&&(n.geometries=a),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),u.length>0&&(n.shapes=u),f.length>0&&(n.skeletons=f),d.length>0&&(n.animations=d),p.length>0&&(n.nodes=p)}return n.object=r,n;function o(a){let l=[];for(let c in a){let h=a[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){let r=t.children[n];this.add(r.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}};Se.DEFAULT_UP=new L(0,1,0);Se.DEFAULT_MATRIX_AUTO_UPDATE=!0;Se.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var $n=class extends Se{constructor(){super(),this.isGroup=!0,this.type="Group"}},Ky={type:"move"},to=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new $n,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new $n,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new L,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new L),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new $n,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new L,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new L,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,n){let r=null,s=null,o=null,a=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){o=!0;for(let v of t.hand.values()){let g=e.getJointPose(v,n),m=this._getHandJoint(c,v);g!==null&&(m.matrix.fromArray(g.transform.matrix),m.matrix.decompose(m.position,m.rotation,m.scale),m.matrixWorldNeedsUpdate=!0,m.jointRadius=g.radius),m.visible=g!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],f=h.position.distanceTo(u.position),d=.02,p=.005;c.inputState.pinching&&f>d+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&f<=d-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(s=e.getPose(t.gripSpace,n),s!==null&&(l.matrix.fromArray(s.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,s.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(s.linearVelocity)):l.hasLinearVelocity=!1,s.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(s.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));a!==null&&(r=e.getPose(t.targetRaySpace,n),r===null&&s!==null&&(r=s),r!==null&&(a.matrix.fromArray(r.transform.matrix),a.matrix.decompose(a.position,a.rotation,a.scale),a.matrixWorldNeedsUpdate=!0,r.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(r.linearVelocity)):a.hasLinearVelocity=!1,r.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(r.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(Ky)))}return a!==null&&(a.visible=r!==null),l!==null&&(l.visible=s!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let n=new $n;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}},Hv={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},as={h:0,s:0,l:0},_u={h:0,s:0,l:0};function Mp(i,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?i+(t-i)*6*e:e<1/2?t:e<2/3?i+(t-i)*6*(2/3-e):i}var ot=class{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){let r=t;r&&r.isColor?this.copy(r):typeof r=="number"?this.setHex(r):typeof r=="string"&&this.setStyle(r)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=Pe){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,me.colorSpaceToWorking(this,e),this}setRGB(t,e,n,r=me.workingColorSpace){return this.r=t,this.g=e,this.b=n,me.colorSpaceToWorking(this,r),this}setHSL(t,e,n,r=me.workingColorSpace){if(t=Jm(t,1),e=ne(e,0,1),n=ne(n,0,1),e===0)this.r=this.g=this.b=n;else{let s=n<=.5?n*(1+e):n+e-n*e,o=2*n-s;this.r=Mp(o,s,t+1/3),this.g=Mp(o,s,t),this.b=Mp(o,s,t-1/3)}return me.colorSpaceToWorking(this,r),this}setStyle(t,e=Pe){function n(s){s!==void 0&&parseFloat(s)<1&&Rt("Color: Alpha component of "+t+" will be ignored.")}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(t)){let s,o=r[1],a=r[2];switch(o){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,e);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,e);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,e);break;default:Rt("Color: Unknown color model "+t)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(t)){let s=r[1],o=s.length;if(o===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,e);if(o===6)return this.setHex(parseInt(s,16),e);Rt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=Pe){let n=Hv[t.toLowerCase()];return n!==void 0?this.setHex(n,e):Rt("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Hr(t.r),this.g=Hr(t.g),this.b=Hr(t.b),this}copyLinearToSRGB(t){return this.r=aa(t.r),this.g=aa(t.g),this.b=aa(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=Pe){return me.workingToColorSpace(qn.copy(this),t),Math.round(ne(qn.r*255,0,255))*65536+Math.round(ne(qn.g*255,0,255))*256+Math.round(ne(qn.b*255,0,255))}getHexString(t=Pe){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=me.workingColorSpace){me.workingToColorSpace(qn.copy(this),e);let n=qn.r,r=qn.g,s=qn.b,o=Math.max(n,r,s),a=Math.min(n,r,s),l,c,h=(a+o)/2;if(a===o)l=0,c=0;else{let u=o-a;switch(c=h<=.5?u/(o+a):u/(2-o-a),o){case n:l=(r-s)/u+(r<s?6:0);break;case r:l=(s-n)/u+2;break;case s:l=(n-r)/u+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=me.workingColorSpace){return me.workingToColorSpace(qn.copy(this),e),t.r=qn.r,t.g=qn.g,t.b=qn.b,t}getStyle(t=Pe){me.workingToColorSpace(qn.copy(this),t);let e=qn.r,n=qn.g,r=qn.b;return t!==Pe?`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(r*255)})`}offsetHSL(t,e,n){return this.getHSL(as),this.setHSL(as.h+t,as.s+e,as.l+n)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){this.getHSL(as),t.getHSL(_u);let n=Ol(as.h,_u.h,e),r=Ol(as.s,_u.s,e),s=Ol(as.l,_u.l,e);return this.setHSL(n,r,s),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,n=this.g,r=this.b,s=t.elements;return this.r=s[0]*e+s[3]*n+s[6]*r,this.g=s[1]*e+s[4]*n+s[7]*r,this.b=s[2]*e+s[5]*n+s[8]*r,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},qn=new ot;ot.NAMES=Hv;var Jl=class i{constructor(t,e=25e-5){this.isFogExp2=!0,this.name="",this.color=new ot(t),this.density=e}clone(){return new i(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}},eo=class i{constructor(t,e=1,n=1e3){this.isFog=!0,this.name="",this.color=new ot(t),this.near=e,this.far=n}clone(){return new i(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},or=class extends Se{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new bn,this.environmentIntensity=1,this.environmentRotation=new bn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),t.background!==null&&(this.background=t.background.clone()),t.environment!==null&&(this.environment=t.environment.clone()),t.fog!==null&&(this.fog=t.fog.clone()),this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),t.overrideMaterial!==null&&(this.overrideMaterial=t.overrideMaterial.clone()),this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},tr=new L,Fr=new L,bp=new L,Ur=new L,Wo=new L,Xo=new L,qg=new L,Sp=new L,wp=new L,Ep=new L,Tp=new ye,Ap=new ye,Rp=new ye,ir=class i{constructor(t=new L,e=new L,n=new L){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,r){r.subVectors(n,e),tr.subVectors(t,e),r.cross(tr);let s=r.lengthSq();return s>0?r.multiplyScalar(1/Math.sqrt(s)):r.set(0,0,0)}static getBarycoord(t,e,n,r,s){tr.subVectors(r,e),Fr.subVectors(n,e),bp.subVectors(t,e);let o=tr.dot(tr),a=tr.dot(Fr),l=tr.dot(bp),c=Fr.dot(Fr),h=Fr.dot(bp),u=o*c-a*a;if(u===0)return s.set(0,0,0),null;let f=1/u,d=(c*l-a*h)*f,p=(o*h-a*l)*f;return s.set(1-d-p,p,d)}static containsPoint(t,e,n,r){return this.getBarycoord(t,e,n,r,Ur)===null?!1:Ur.x>=0&&Ur.y>=0&&Ur.x+Ur.y<=1}static getInterpolation(t,e,n,r,s,o,a,l){return this.getBarycoord(t,e,n,r,Ur)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(s,Ur.x),l.addScaledVector(o,Ur.y),l.addScaledVector(a,Ur.z),l)}static getInterpolatedAttribute(t,e,n,r,s,o){return Tp.setScalar(0),Ap.setScalar(0),Rp.setScalar(0),Tp.fromBufferAttribute(t,e),Ap.fromBufferAttribute(t,n),Rp.fromBufferAttribute(t,r),o.setScalar(0),o.addScaledVector(Tp,s.x),o.addScaledVector(Ap,s.y),o.addScaledVector(Rp,s.z),o}static isFrontFacing(t,e,n,r){return tr.subVectors(n,e),Fr.subVectors(t,e),tr.cross(Fr).dot(r)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,r){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[r]),this}setFromAttributeAndIndices(t,e,n,r){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,r),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return tr.subVectors(this.c,this.b),Fr.subVectors(this.a,this.b),tr.cross(Fr).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return i.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return i.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,n,r,s){return i.getInterpolation(t,this.a,this.b,this.c,e,n,r,s)}containsPoint(t){return i.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return i.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let n=this.a,r=this.b,s=this.c,o,a;Wo.subVectors(r,n),Xo.subVectors(s,n),Sp.subVectors(t,n);let l=Wo.dot(Sp),c=Xo.dot(Sp);if(l<=0&&c<=0)return e.copy(n);wp.subVectors(t,r);let h=Wo.dot(wp),u=Xo.dot(wp);if(h>=0&&u<=h)return e.copy(r);let f=l*u-h*c;if(f<=0&&l>=0&&h<=0)return o=l/(l-h),e.copy(n).addScaledVector(Wo,o);Ep.subVectors(t,s);let d=Wo.dot(Ep),p=Xo.dot(Ep);if(p>=0&&d<=p)return e.copy(s);let v=d*c-l*p;if(v<=0&&c>=0&&p<=0)return a=c/(c-p),e.copy(n).addScaledVector(Xo,a);let g=h*p-d*u;if(g<=0&&u-h>=0&&d-p>=0)return qg.subVectors(s,r),a=(u-h)/(u-h+(d-p)),e.copy(r).addScaledVector(qg,a);let m=1/(g+v+f);return o=v*m,a=f*m,e.copy(n).addScaledVector(Wo,o).addScaledVector(Xo,a)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},fn=class{constructor(t=new L(1/0,1/0,1/0),e=new L(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(er.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(er.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=er.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let n=t.geometry;if(n!==void 0){let s=n.getAttribute("position");if(e===!0&&s!==void 0&&t.isInstancedMesh!==!0)for(let o=0,a=s.count;o<a;o++)t.isMesh===!0?t.getVertexPosition(o,er):er.fromBufferAttribute(s,o),er.applyMatrix4(t.matrixWorld),this.expandByPoint(er);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),yu.copy(t.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),yu.copy(n.boundingBox)),yu.applyMatrix4(t.matrixWorld),this.union(yu)}let r=t.children;for(let s=0,o=r.length;s<o;s++)this.expandByObject(r[s],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,er),er.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,n;return t.normal.x>0?(e=t.normal.x*this.min.x,n=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,n=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z),e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(Sl),Mu.subVectors(this.max,Sl),qo.subVectors(t.a,Sl),Yo.subVectors(t.b,Sl),$o.subVectors(t.c,Sl),ls.subVectors(Yo,qo),cs.subVectors($o,Yo),Bs.subVectors(qo,$o);let e=[0,-ls.z,ls.y,0,-cs.z,cs.y,0,-Bs.z,Bs.y,ls.z,0,-ls.x,cs.z,0,-cs.x,Bs.z,0,-Bs.x,-ls.y,ls.x,0,-cs.y,cs.x,0,-Bs.y,Bs.x,0];return!Cp(e,qo,Yo,$o,Mu)||(e=[1,0,0,0,1,0,0,0,1],!Cp(e,qo,Yo,$o,Mu))?!1:(bu.crossVectors(ls,cs),e=[bu.x,bu.y,bu.z],Cp(e,qo,Yo,$o,Mu))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,er).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(er).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(Br[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),Br[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),Br[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),Br[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),Br[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),Br[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),Br[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),Br[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(Br),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},Br=[new L,new L,new L,new L,new L,new L,new L,new L],er=new L,yu=new fn,qo=new L,Yo=new L,$o=new L,ls=new L,cs=new L,Bs=new L,Sl=new L,Mu=new L,bu=new L,Os=new L;function Cp(i,t,e,n,r){for(let s=0,o=i.length-3;s<=o;s+=3){Os.fromArray(i,s);let a=r.x*Math.abs(Os.x)+r.y*Math.abs(Os.y)+r.z*Math.abs(Os.z),l=t.dot(Os),c=e.dot(Os),h=n.dot(Os);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}var kr=Jy();function Jy(){let i=new ArrayBuffer(4),t=new Float32Array(i),e=new Uint32Array(i),n=new Uint32Array(512),r=new Uint32Array(512);for(let l=0;l<256;++l){let c=l-127;c<-27?(n[l]=0,n[l|256]=32768,r[l]=24,r[l|256]=24):c<-14?(n[l]=1024>>-c-14,n[l|256]=1024>>-c-14|32768,r[l]=-c-1,r[l|256]=-c-1):c<=15?(n[l]=c+15<<10,n[l|256]=c+15<<10|32768,r[l]=13,r[l|256]=13):c<128?(n[l]=31744,n[l|256]=64512,r[l]=24,r[l|256]=24):(n[l]=31744,n[l|256]=64512,r[l]=13,r[l|256]=13)}let s=new Uint32Array(2048),o=new Uint32Array(64),a=new Uint32Array(64);for(let l=1;l<1024;++l){let c=l<<13,h=0;for(;(c&8388608)===0;)c<<=1,h-=8388608;c&=-8388609,h+=947912704,s[l]=c|h}for(let l=1024;l<2048;++l)s[l]=939524096+(l-1024<<13);for(let l=1;l<31;++l)o[l]=l<<23;o[31]=1199570944,o[32]=2147483648;for(let l=33;l<63;++l)o[l]=2147483648+(l-32<<23);o[63]=3347054592;for(let l=1;l<64;++l)l!==32&&(a[l]=1024);return{floatView:t,uint32View:e,baseTable:n,shiftTable:r,mantissaTable:s,exponentTable:o,offsetTable:a}}function vi(i){Math.abs(i)>65504&&Rt("DataUtils.toHalfFloat(): Value out of range."),i=ne(i,-65504,65504),kr.floatView[0]=i;let t=kr.uint32View[0],e=t>>23&511;return kr.baseTable[e]+((t&8388607)>>kr.shiftTable[e])}function Nl(i){let t=i>>10;return kr.uint32View[0]=kr.mantissaTable[kr.offsetTable[t]+(i&1023)]+kr.exponentTable[t],kr.floatView[0]}var hf=class{static toHalfFloat(t){return vi(t)}static fromHalfFloat(t){return Nl(t)}},xn=new L,Su=new et,jy=0,le=class extends yi{constructor(t,e,n=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:jy++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=Nh,this.updateRanges=[],this.gpuType=yn,this.version=0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let r=0,s=this.itemSize;r<s;r++)this.array[t+r]=e.array[n+r];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)Su.fromBufferAttribute(this,e),Su.applyMatrix3(t),this.setXY(e,Su.x,Su.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)xn.fromBufferAttribute(this,e),xn.applyMatrix3(t),this.setXYZ(e,xn.x,xn.y,xn.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)xn.fromBufferAttribute(this,e),xn.applyMatrix4(t),this.setXYZ(e,xn.x,xn.y,xn.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)xn.fromBufferAttribute(this,e),xn.applyNormalMatrix(t),this.setXYZ(e,xn.x,xn.y,xn.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)xn.fromBufferAttribute(this,e),xn.transformDirection(t),this.setXYZ(e,xn.x,xn.y,xn.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];return this.normalized&&(n=ai(n,this.array)),n}setComponent(t,e,n){return this.normalized&&(n=ue(n,this.array)),this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=ai(e,this.array)),e}setX(t,e){return this.normalized&&(e=ue(e,this.array)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=ai(e,this.array)),e}setY(t,e){return this.normalized&&(e=ue(e,this.array)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=ai(e,this.array)),e}setZ(t,e){return this.normalized&&(e=ue(e,this.array)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=ai(e,this.array)),e}setW(t,e){return this.normalized&&(e=ue(e,this.array)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array)),this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,r){return t*=this.itemSize,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array),r=ue(r,this.array)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=r,this}setXYZW(t,e,n,r,s){return t*=this.itemSize,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array),r=ue(r,this.array),s=ue(s,this.array)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=r,this.array[t+3]=s,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}},uf=class extends le{constructor(t,e,n){super(new Int8Array(t),e,n)}},ff=class extends le{constructor(t,e,n){super(new Uint8Array(t),e,n)}},df=class extends le{constructor(t,e,n){super(new Uint8ClampedArray(t),e,n)}},pf=class extends le{constructor(t,e,n){super(new Int16Array(t),e,n)}},xa=class extends le{constructor(t,e,n){super(new Uint16Array(t),e,n)}},mf=class extends le{constructor(t,e,n){super(new Int32Array(t),e,n)}},va=class extends le{constructor(t,e,n){super(new Uint32Array(t),e,n)}},gf=class extends le{constructor(t,e,n){super(new Uint16Array(t),e,n),this.isFloat16BufferAttribute=!0}getX(t){let e=Nl(this.array[t*this.itemSize]);return this.normalized&&(e=ai(e,this.array)),e}setX(t,e){return this.normalized&&(e=ue(e,this.array)),this.array[t*this.itemSize]=vi(e),this}getY(t){let e=Nl(this.array[t*this.itemSize+1]);return this.normalized&&(e=ai(e,this.array)),e}setY(t,e){return this.normalized&&(e=ue(e,this.array)),this.array[t*this.itemSize+1]=vi(e),this}getZ(t){let e=Nl(this.array[t*this.itemSize+2]);return this.normalized&&(e=ai(e,this.array)),e}setZ(t,e){return this.normalized&&(e=ue(e,this.array)),this.array[t*this.itemSize+2]=vi(e),this}getW(t){let e=Nl(this.array[t*this.itemSize+3]);return this.normalized&&(e=ai(e,this.array)),e}setW(t,e){return this.normalized&&(e=ue(e,this.array)),this.array[t*this.itemSize+3]=vi(e),this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array)),this.array[t+0]=vi(e),this.array[t+1]=vi(n),this}setXYZ(t,e,n,r){return t*=this.itemSize,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array),r=ue(r,this.array)),this.array[t+0]=vi(e),this.array[t+1]=vi(n),this.array[t+2]=vi(r),this}setXYZW(t,e,n,r,s){return t*=this.itemSize,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array),r=ue(r,this.array),s=ue(s,this.array)),this.array[t+0]=vi(e),this.array[t+1]=vi(n),this.array[t+2]=vi(r),this.array[t+3]=vi(s),this}},ct=class extends le{constructor(t,e,n){super(new Float32Array(t),e,n)}},Qy=new fn,wl=new L,Ip=new L,vn=class{constructor(t=new L,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let n=this.center;e!==void 0?n.copy(e):Qy.setFromPoints(t).getCenter(n);let r=0;for(let s=0,o=t.length;s<o;s++)r=Math.max(r,n.distanceToSquared(t[s]));return this.radius=Math.sqrt(r),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let n=this.center.distanceToSquared(t);return e.copy(t),n>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;wl.subVectors(t,this.center);let e=wl.lengthSq();if(e>this.radius*this.radius){let n=Math.sqrt(e),r=(n-this.radius)*.5;this.center.addScaledVector(wl,r/n),this.radius+=r}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(Ip.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(wl.copy(t.center).add(Ip)),this.expandByPoint(wl.copy(t.center).sub(Ip))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},tM=0,zi=new Gt,Lp=new Se,Zo=new L,Ri=new fn,El=new fn,Ln=new L,Pt=class i extends yi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:tM++}),this.uuid=Ci(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Sy(t)?va:xa)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let s=new re().getNormalMatrix(t);n.applyNormalMatrix(s),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(t),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return zi.makeRotationFromQuaternion(t),this.applyMatrix4(zi),this}rotateX(t){return zi.makeRotationX(t),this.applyMatrix4(zi),this}rotateY(t){return zi.makeRotationY(t),this.applyMatrix4(zi),this}rotateZ(t){return zi.makeRotationZ(t),this.applyMatrix4(zi),this}translate(t,e,n){return zi.makeTranslation(t,e,n),this.applyMatrix4(zi),this}scale(t,e,n){return zi.makeScale(t,e,n),this.applyMatrix4(zi),this}lookAt(t){return Lp.lookAt(t),Lp.updateMatrix(),this.applyMatrix4(Lp.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Zo).negate(),this.translate(Zo.x,Zo.y,Zo.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let n=[];for(let r=0,s=t.length;r<s;r++){let o=t[r];n.push(o.x,o.y,o.z||0)}this.setAttribute("position",new ct(n,3))}else{let n=Math.min(t.length,e.count);for(let r=0;r<n;r++){let s=t[r];e.setXYZ(r,s.x,s.y,s.z||0)}t.length>e.count&&Rt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new fn);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Kt("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new L(-1/0,-1/0,-1/0),new L(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,r=e.length;n<r;n++){let s=e[n];Ri.setFromBufferAttribute(s),this.morphTargetsRelative?(Ln.addVectors(this.boundingBox.min,Ri.min),this.boundingBox.expandByPoint(Ln),Ln.addVectors(this.boundingBox.max,Ri.max),this.boundingBox.expandByPoint(Ln)):(this.boundingBox.expandByPoint(Ri.min),this.boundingBox.expandByPoint(Ri.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Kt('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new vn);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Kt("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new L,1/0);return}if(t){let n=this.boundingSphere.center;if(Ri.setFromBufferAttribute(t),e)for(let s=0,o=e.length;s<o;s++){let a=e[s];El.setFromBufferAttribute(a),this.morphTargetsRelative?(Ln.addVectors(Ri.min,El.min),Ri.expandByPoint(Ln),Ln.addVectors(Ri.max,El.max),Ri.expandByPoint(Ln)):(Ri.expandByPoint(El.min),Ri.expandByPoint(El.max))}Ri.getCenter(n);let r=0;for(let s=0,o=t.count;s<o;s++)Ln.fromBufferAttribute(t,s),r=Math.max(r,n.distanceToSquared(Ln));if(e)for(let s=0,o=e.length;s<o;s++){let a=e[s],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)Ln.fromBufferAttribute(a,c),l&&(Zo.fromBufferAttribute(t,c),Ln.add(Zo)),r=Math.max(r,n.distanceToSquared(Ln))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&Kt('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){Kt("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=e.position,r=e.normal,s=e.uv,o=this.getAttribute("tangent");(o===void 0||o.count!==n.count)&&(o=new le(new Float32Array(4*n.count),4),this.setAttribute("tangent",o));let a=[],l=[];for(let y=0;y<n.count;y++)a[y]=new L,l[y]=new L;let c=new L,h=new L,u=new L,f=new et,d=new et,p=new et,v=new L,g=new L;function m(y,T,A){c.fromBufferAttribute(n,y),h.fromBufferAttribute(n,T),u.fromBufferAttribute(n,A),f.fromBufferAttribute(s,y),d.fromBufferAttribute(s,T),p.fromBufferAttribute(s,A),h.sub(c),u.sub(c),d.sub(f),p.sub(f);let P=1/(d.x*p.y-p.x*d.y);isFinite(P)&&(v.copy(h).multiplyScalar(p.y).addScaledVector(u,-d.y).multiplyScalar(P),g.copy(u).multiplyScalar(d.x).addScaledVector(h,-p.x).multiplyScalar(P),a[y].add(v),a[T].add(v),a[A].add(v),l[y].add(g),l[T].add(g),l[A].add(g))}let w=this.groups;w.length===0&&(w=[{start:0,count:t.count}]);for(let y=0,T=w.length;y<T;++y){let A=w[y],P=A.start,N=A.count;for(let U=P,D=P+N;U<D;U+=3)m(t.getX(U+0),t.getX(U+1),t.getX(U+2))}let M=new L,_=new L,x=new L,b=new L;function S(y){x.fromBufferAttribute(r,y),b.copy(x);let T=a[y];M.copy(T),M.sub(x.multiplyScalar(x.dot(T))).normalize(),_.crossVectors(b,T);let P=_.dot(l[y])<0?-1:1;o.setXYZW(y,M.x,M.y,M.z,P)}for(let y=0,T=w.length;y<T;++y){let A=w[y],P=A.start,N=A.count;for(let U=P,D=P+N;U<D;U+=3)S(t.getX(U+0)),S(t.getX(U+1)),S(t.getX(U+2))}this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==e.count)n=new le(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let f=0,d=n.count;f<d;f++)n.setXYZ(f,0,0,0);let r=new L,s=new L,o=new L,a=new L,l=new L,c=new L,h=new L,u=new L;if(t)for(let f=0,d=t.count;f<d;f+=3){let p=t.getX(f+0),v=t.getX(f+1),g=t.getX(f+2);r.fromBufferAttribute(e,p),s.fromBufferAttribute(e,v),o.fromBufferAttribute(e,g),h.subVectors(o,s),u.subVectors(r,s),h.cross(u),a.fromBufferAttribute(n,p),l.fromBufferAttribute(n,v),c.fromBufferAttribute(n,g),a.add(h),l.add(h),c.add(h),n.setXYZ(p,a.x,a.y,a.z),n.setXYZ(v,l.x,l.y,l.z),n.setXYZ(g,c.x,c.y,c.z)}else for(let f=0,d=e.count;f<d;f+=3)r.fromBufferAttribute(e,f+0),s.fromBufferAttribute(e,f+1),o.fromBufferAttribute(e,f+2),h.subVectors(o,s),u.subVectors(r,s),h.cross(u),n.setXYZ(f+0,h.x,h.y,h.z),n.setXYZ(f+1,h.x,h.y,h.z),n.setXYZ(f+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)Ln.fromBufferAttribute(t,e),Ln.normalize(),t.setXYZ(e,Ln.x,Ln.y,Ln.z)}toNonIndexed(){function t(a,l){let c=a.array,h=a.itemSize,u=a.normalized,f=new c.constructor(l.length*h),d=0,p=0;for(let v=0,g=l.length;v<g;v++){a.isInterleavedBufferAttribute?d=l[v]*a.data.stride+a.offset:d=l[v]*h;for(let m=0;m<h;m++)f[p++]=c[d++]}return new le(f,h,u)}if(this.index===null)return Rt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new i,n=this.index.array,r=this.attributes;for(let a in r){let l=r[a],c=t(l,n);e.setAttribute(a,c)}let s=this.morphAttributes;for(let a in s){let l=[],c=s[a];for(let h=0,u=c.length;h<u;h++){let f=c[h],d=t(f,n);l.push(d)}e.morphAttributes[a]=l}e.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,l=o.length;a<l;a++){let c=o[a];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let n=this.attributes;for(let l in n){let c=n[l];t.data.attributes[l]=c.toJSON(t.data)}let r={},s=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,f=c.length;u<f;u++){let d=c[u];h.push(d.toJSON(t.data))}h.length>0&&(r[l]=h,s=!0)}s&&(t.data.morphAttributes=r,t.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(t.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(t.data.boundingSphere=a.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let n=t.index;n!==null&&this.setIndex(n.clone());let r=t.attributes;for(let c in r){let h=r[c];this.setAttribute(c,h.clone(e))}let s=t.morphAttributes;for(let c in s){let h=[],u=s[c];for(let f=0,d=u.length;f<d;f++)h.push(u[f].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let o=t.groups;for(let c=0,h=o.length;c<h;c++){let u=o[c];this.addGroup(u.start,u.count,u.materialIndex)}let a=t.boundingBox;a!==null&&(this.boundingBox=a.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},gs=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=Nh,this.updateRanges=[],this.version=0,this.uuid=Ci()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,n){t*=this.stride,n*=e.stride;for(let r=0,s=this.stride;r<s;r++)this.array[t+r]=e.array[n+r];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Ci()),t.arrayBuffers[this.array.buffer._uuid]===void 0&&(t.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let e=new this.array.constructor(t.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(e,this.stride);return n.setUsage(this.usage),n}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){t.arrayBuffers===void 0&&(t.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Ci()),t.arrayBuffers[this.array.buffer._uuid]===void 0&&(t.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer)));let e={uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride};return e.usage=this.usage,e}},oi=new L,Wr=class i{constructor(t,e,n,r=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=n,this.normalized=r}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,n=this.data.count;e<n;e++)oi.fromBufferAttribute(this,e),oi.applyMatrix4(t),this.setXYZ(e,oi.x,oi.y,oi.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)oi.fromBufferAttribute(this,e),oi.applyNormalMatrix(t),this.setXYZ(e,oi.x,oi.y,oi.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)oi.fromBufferAttribute(this,e),oi.transformDirection(t),this.setXYZ(e,oi.x,oi.y,oi.z);return this}getComponent(t,e){let n=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(n=ai(n,this.array)),n}setComponent(t,e,n){return this.normalized&&(n=ue(n,this.array)),this.data.array[t*this.data.stride+this.offset+e]=n,this}setX(t,e){return this.normalized&&(e=ue(e,this.array)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=ue(e,this.array)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=ue(e,this.array)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=ue(e,this.array)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=ai(e,this.array)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=ai(e,this.array)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=ai(e,this.array)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=ai(e,this.array)),e}setXY(t,e,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this}setXYZ(t,e,n,r){return t=t*this.data.stride+this.offset,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array),r=ue(r,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=r,this}setXYZW(t,e,n,r,s){return t=t*this.data.stride+this.offset,this.normalized&&(e=ue(e,this.array),n=ue(n,this.array),r=ue(r,this.array),s=ue(s,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=r,this.data.array[t+3]=s,this}clone(t){if(t===void 0){da("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let n=0;n<this.count;n++){let r=n*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)e.push(this.data.array[r+s])}return new le(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new i(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){da("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let n=0;n<this.count;n++){let r=n*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)e.push(this.data.array[r+s])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}},Pp=new L,eM=new L,nM=new re,ki=class{constructor(t=new L(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,r){return this.normal.set(t,e,n),this.constant=r,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){let r=Pp.subVectors(n,e).cross(eM.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(r,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,n=!0){let r=t.delta(Pp),s=this.normal.dot(r);if(s===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let o=-(t.start.dot(this.normal)+this.constant)/s;return n===!0&&(o<0||o>1)?null:e.copy(t.start).addScaledVector(r,o)}intersectsLine(t){let e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let n=e||nM.getNormalMatrix(t),r=this.coplanarPoint(Pp).applyMatrix4(t),s=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(s),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},iM=0,Sn=class extends yi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:iM++}),this.uuid=Ci(),this.name="",this.type="Material",this.blending=vo,this.side=Kr,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=xd,this.blendDst=vd,this.blendEquation=Es,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new ot(0,0,0),this.blendAlpha=0,this.depthFunc=Ks,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Vm,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Bl,this.stencilZFail=Bl,this.stencilZPass=Bl,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let n=t[e];if(n===void 0){Rt(`Material: parameter '${e}' has value of undefined.`);continue}let r=this[e];if(r===void 0){Rt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}r&&r.isColor?r.set(n):r&&r.isVector2&&n&&n.isVector2||r&&r.isEuler&&n&&n.isEuler||r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(s=>s.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function r(s){let o=[];for(let a in s){let l=s[a];delete l.metadata,o.push(l)}return o}if(e){let s=r(t.textures),o=r(t.images);s.length>0&&(n.textures=s),o.length>0&&(n.images=o)}return n}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new ot().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessRange=t.iridescenceThicknessRange),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(n=>new ki().fromJSON(n))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let n=t.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new et().fromArray(n)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new et().fromArray(t.clearcoatNormalScale)),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,n=null;if(e!==null){let r=e.length;n=new Array(r);for(let s=0;s!==r;++s)n[s]=e[s].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}},_a=class extends Sn{constructor(t){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new ot(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.rotation=t.rotation,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},Ko,Tl=new L,Jo=new L,jo=new L,Qo=new et,Al=new et,Gv=new Gt,wu=new L,Rl=new L,Eu=new L,Yg=new et,Dp=new et,$g=new et,jl=class extends Se{constructor(t=new _a){if(super(),this.isSprite=!0,this.type="Sprite",Ko===void 0){Ko=new Pt;let e=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),n=new gs(e,5);Ko.setIndex([0,1,2,0,2,3]),Ko.setAttribute("position",new Wr(n,3,0,!1)),Ko.setAttribute("uv",new Wr(n,2,3,!1))}this.geometry=Ko,this.material=t,this.center=new et(.5,.5),this.count=1}intersectsFrustum(t){return t.intersectsSprite(this)}raycast(t,e){t.camera===null&&Kt('Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),Jo.setFromMatrixScale(this.matrixWorld),Gv.copy(t.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(t.camera.matrixWorldInverse,this.matrixWorld),jo.setFromMatrixPosition(this.modelViewMatrix),t.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Jo.multiplyScalar(-jo.z);let n=this.material.rotation,r,s;n!==0&&(s=Math.cos(n),r=Math.sin(n));let o=this.center;Tu(wu.set(-.5,-.5,0),jo,o,Jo,r,s),Tu(Rl.set(.5,-.5,0),jo,o,Jo,r,s),Tu(Eu.set(.5,.5,0),jo,o,Jo,r,s),Yg.set(0,0),Dp.set(1,0),$g.set(1,1);let a=t.ray.intersectTriangle(wu,Rl,Eu,!1,Tl);if(a===null&&(Tu(Rl.set(-.5,.5,0),jo,o,Jo,r,s),Dp.set(0,1),a=t.ray.intersectTriangle(wu,Eu,Rl,!1,Tl),a===null))return;let l=t.ray.origin.distanceTo(Tl);l<t.near||l>t.far||e.push({distance:l,point:Tl.clone(),uv:ir.getInterpolation(Tl,wu,Rl,Eu,Yg,Dp,$g,new et),face:null,object:this})}copy(t,e){return super.copy(t,e),t.center!==void 0&&this.center.copy(t.center),this.material=t.material,this}};function Tu(i,t,e,n,r,s){Qo.subVectors(i,e).addScalar(.5).multiply(n),r!==void 0?(Al.x=s*Qo.x-r*Qo.y,Al.y=r*Qo.x+s*Qo.y):Al.copy(Qo),i.copy(t),i.x+=Al.x,i.y+=Al.y,i.applyMatrix4(Gv)}var Au=new L,Zg=new L,Ql=class extends Se{constructor(){super(),this.isLOD=!0,this._currentLevel=0,this.type="LOD",Object.defineProperties(this,{levels:{enumerable:!0,value:[]}}),this.autoUpdate=!0}copy(t){super.copy(t,!1);let e=t.levels;for(let n=0,r=e.length;n<r;n++){let s=e[n];this.addLevel(s.object.clone(),s.distance,s.hysteresis)}return this.autoUpdate=t.autoUpdate,this}addLevel(t,e=0,n=0){e=Math.abs(e);let r=this.levels,s;for(s=0;s<r.length&&!(e<r[s].distance);s++);return r.splice(s,0,{distance:e,hysteresis:n,object:t}),this.add(t),this}removeLevel(t){let e=this.levels;for(let n=0;n<e.length;n++)if(e[n].distance===t){let r=e.splice(n,1);return this.remove(r[0].object),!0}return!1}getCurrentLevel(){return this._currentLevel}getObjectForDistance(t){let e=this.levels;if(e.length>0){let n,r;for(n=1,r=e.length;n<r;n++){let s=e[n].distance;if(e[n].object.visible&&(s-=s*e[n].hysteresis),t<s)break}return e[n-1].object}return null}raycast(t,e){if(this.levels.length>0){Au.setFromMatrixPosition(this.matrixWorld);let r=t.ray.origin.distanceTo(Au);this.getObjectForDistance(r).raycast(t,e)}}update(t){let e=this.levels;if(e.length>1){Au.setFromMatrixPosition(t.matrixWorld),Zg.setFromMatrixPosition(this.matrixWorld);let n=Au.distanceTo(Zg)/t.zoom;e[0].object.visible=!0;let r,s;for(r=1,s=e.length;r<s;r++){let o=e[r].distance;if(e[r].object.visible&&(o-=o*e[r].hysteresis),n>=o)e[r-1].object.visible=!1,e[r].object.visible=!0;else break}for(this._currentLevel=r-1;r<s;r++)e[r].object.visible=!1}}toJSON(t){let e=super.toJSON(t);e.object.autoUpdate=this.autoUpdate,e.object.levels=[];let n=this.levels;for(let r=0,s=n.length;r<s;r++){let o=n[r];e.object.levels.push({object:o.object.uuid,distance:o.distance,hysteresis:o.hysteresis})}return e}},Or=new L,Np=new L,Ru=new L,Cu=new L,Xr=class{constructor(t=new L,e=new L(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Or)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let n=e.dot(this.direction);return n<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=Or.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Or.copy(this.origin).addScaledVector(this.direction,e),Or.distanceToSquared(t))}distanceSqToSegment(t,e,n,r){Np.copy(t).add(e).multiplyScalar(.5),Ru.copy(e).sub(t).normalize(),Cu.copy(this.origin).sub(Np);let s=t.distanceTo(e)*.5,o=-this.direction.dot(Ru),a=Cu.dot(this.direction),l=-Cu.dot(Ru),c=Cu.lengthSq(),h=Math.abs(1-o*o),u,f,d,p;if(h>0)if(u=o*l-a,f=o*a-l,p=s*h,u>=0)if(f>=-p)if(f<=p){let v=1/h;u*=v,f*=v,d=u*(u+o*f+2*a)+f*(o*u+f+2*l)+c}else f=s,u=Math.max(0,-(o*f+a)),d=-u*u+f*(f+2*l)+c;else f=-s,u=Math.max(0,-(o*f+a)),d=-u*u+f*(f+2*l)+c;else f<=-p?(u=Math.max(0,-(-o*s+a)),f=u>0?-s:Math.min(Math.max(-s,-l),s),d=-u*u+f*(f+2*l)+c):f<=p?(u=0,f=Math.min(Math.max(-s,-l),s),d=f*(f+2*l)+c):(u=Math.max(0,-(o*s+a)),f=u>0?s:Math.min(Math.max(-s,-l),s),d=-u*u+f*(f+2*l)+c);else f=o>0?-s:s,u=Math.max(0,-(o*f+a)),d=-u*u+f*(f+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),r&&r.copy(Np).addScaledVector(Ru,f),d}intersectSphere(t,e){if(t.radius<0)return null;Or.subVectors(t.center,this.origin);let n=Or.dot(this.direction),r=Or.dot(Or)-n*n,s=t.radius*t.radius;if(r>s)return null;let o=Math.sqrt(s-r),a=n-o,l=n+o;return l<0?null:a<0?this.at(l,e):this.at(a,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){let n=this.distanceToPlane(t);return n===null?null:this.at(n,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let n,r,s,o,a,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,f=this.origin;return c>=0?(n=(t.min.x-f.x)*c,r=(t.max.x-f.x)*c):(n=(t.max.x-f.x)*c,r=(t.min.x-f.x)*c),h>=0?(s=(t.min.y-f.y)*h,o=(t.max.y-f.y)*h):(s=(t.max.y-f.y)*h,o=(t.min.y-f.y)*h),n>o||s>r||((s>n||isNaN(n))&&(n=s),(o<r||isNaN(r))&&(r=o),u>=0?(a=(t.min.z-f.z)*u,l=(t.max.z-f.z)*u):(a=(t.max.z-f.z)*u,l=(t.min.z-f.z)*u),n>l||a>r)||((a>n||n!==n)&&(n=a),(l<r||r!==r)&&(r=l),r<0)?null:this.at(n>=0?n:r,e)}intersectsBox(t){return this.intersectBox(t,Or)!==null}intersectTriangle(t,e,n,r,s){let o=this.origin,a=this.direction,l=a.x,c=a.y,h=a.z,u=t.x-o.x,f=t.y-o.y,d=t.z-o.z,p=e.x-o.x,v=e.y-o.y,g=e.z-o.z,m=n.x-o.x,w=n.y-o.y,M=n.z-o.z,_=Math.abs(l),x=Math.abs(c),b=Math.abs(h),S,y,T,A,P,N,U,D,O,q,W,tt;if(_>=x&&_>=b?(T=l,N=u,O=p,tt=m,l>=0?(S=c,y=h,A=f,P=d,U=v,D=g,q=w,W=M):(S=h,y=c,A=d,P=f,U=g,D=v,q=M,W=w)):x>=b?(T=c,N=f,O=v,tt=w,c>=0?(S=h,y=l,A=d,P=u,U=g,D=p,q=M,W=m):(S=l,y=h,A=u,P=d,U=p,D=g,q=m,W=M)):(T=h,N=d,O=g,tt=M,h>=0?(S=l,y=c,A=u,P=f,U=p,D=v,q=m,W=w):(S=c,y=l,A=f,P=u,U=v,D=p,q=w,W=m)),T===0)return null;let Z=S/T,at=y/T,lt=1/T,Bt=A-Z*N,Ct=P-at*N,ae=U-Z*O,ie=D-at*O,ee=q-Z*tt,it=W-at*tt,ft=ee*ie-it*ae,wt=Bt*it-Ct*ee,te=ae*Ct-ie*Bt;if(r){if(ft<0||wt<0||te<0)return null}else if((ft<0||wt<0||te<0)&&(ft>0||wt>0||te>0))return null;let xt=ft+wt+te;if(xt===0)return null;let zt=lt*(ft*N+wt*O+te*tt);return(xt>0?zt<0:zt>0)?null:this.at(zt/xt,s)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Pn=class extends Sn{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new ot(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new bn,this.combine=za,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},Kg=new Gt,zs=new Xr,Iu=new vn,Jg=new L,Lu=new L,Pu=new L,Du=new L,Fp=new L,Nu=new L,jg=new L,Fu=new L,It=class extends Se{constructor(t=new Pt,e=new Pn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=t.morphTargetInfluences.slice()),t.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary)),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let r=e[n[0]];if(r!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,o=r.length;s<o;s++){let a=r[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}getVertexPosition(t,e){let n=this.geometry,r=n.attributes.position,s=n.morphAttributes.position,o=n.morphTargetsRelative;e.fromBufferAttribute(r,t);let a=this.morphTargetInfluences;if(s&&a){Nu.set(0,0,0);for(let l=0,c=s.length;l<c;l++){let h=a[l],u=s[l];h!==0&&(Fp.fromBufferAttribute(u,t),o?Nu.addScaledVector(Fp,h):Nu.addScaledVector(Fp.sub(e),h))}e.add(Nu)}return e}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,r=this.material,s=this.matrixWorld;r!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),Iu.copy(n.boundingSphere),Iu.applyMatrix4(s),zs.copy(t.ray).recast(t.near),!(Iu.containsPoint(zs.origin)===!1&&(zs.intersectSphere(Iu,Jg)===null||zs.origin.distanceToSquared(Jg)>(t.far-t.near)**2))&&(Kg.copy(s).invert(),zs.copy(t.ray).applyMatrix4(Kg),!(n.boundingBox!==null&&zs.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(t,e,zs)))}_computeIntersections(t,e,n){let r,s=this.geometry,o=this.material,a=s.index,l=s.attributes.position,c=s.attributes.uv,h=s.attributes.uv1,u=s.attributes.normal,f=s.groups,d=s.drawRange;if(a!==null)if(Array.isArray(o))for(let p=0,v=f.length;p<v;p++){let g=f[p],m=o[g.materialIndex],w=Math.max(g.start,d.start),M=Math.min(a.count,Math.min(g.start+g.count,d.start+d.count));for(let _=w,x=M;_<x;_+=3){let b=a.getX(_),S=a.getX(_+1),y=a.getX(_+2);r=Uu(this,m,t,n,c,h,u,b,S,y),r&&(r.faceIndex=Math.floor(_/3),r.face.materialIndex=g.materialIndex,e.push(r))}}else{let p=Math.max(0,d.start),v=Math.min(a.count,d.start+d.count);for(let g=p,m=v;g<m;g+=3){let w=a.getX(g),M=a.getX(g+1),_=a.getX(g+2);r=Uu(this,o,t,n,c,h,u,w,M,_),r&&(r.faceIndex=Math.floor(g/3),e.push(r))}}else if(l!==void 0)if(Array.isArray(o))for(let p=0,v=f.length;p<v;p++){let g=f[p],m=o[g.materialIndex],w=Math.max(g.start,d.start),M=Math.min(l.count,Math.min(g.start+g.count,d.start+d.count));for(let _=w,x=M;_<x;_+=3){let b=_,S=_+1,y=_+2;r=Uu(this,m,t,n,c,h,u,b,S,y),r&&(r.faceIndex=Math.floor(_/3),r.face.materialIndex=g.materialIndex,e.push(r))}}else{let p=Math.max(0,d.start),v=Math.min(l.count,d.start+d.count);for(let g=p,m=v;g<m;g+=3){let w=g,M=g+1,_=g+2;r=Uu(this,o,t,n,c,h,u,w,M,_),r&&(r.faceIndex=Math.floor(g/3),e.push(r))}}}};function rM(i,t,e,n,r,s,o,a){let l;if(t.side===Tn?l=n.intersectTriangle(o,s,r,!0,a):l=n.intersectTriangle(r,s,o,t.side===Kr,a),l===null)return null;Fu.copy(a),Fu.applyMatrix4(i.matrixWorld);let c=e.ray.origin.distanceTo(Fu);return c<e.near||c>e.far?null:{distance:c,point:Fu.clone(),object:i}}function Uu(i,t,e,n,r,s,o,a,l,c){i.getVertexPosition(a,Lu),i.getVertexPosition(l,Pu),i.getVertexPosition(c,Du);let h=rM(i,t,e,n,Lu,Pu,Du,jg);if(h){let u=new L;ir.getBarycoord(jg,Lu,Pu,Du,u),r&&(h.uv=ir.getInterpolatedAttribute(r,a,l,c,u,new et)),s&&(h.uv1=ir.getInterpolatedAttribute(s,a,l,c,u,new et)),o&&(h.normal=ir.getInterpolatedAttribute(o,a,l,c,u,new L),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let f={a,b:l,c,normal:new L,materialIndex:0};ir.getNormal(Lu,Pu,Du,f.normal),h.face=f,h.barycoord=u}return h}var Cl=new ye,Qg=new ye,tx=new ye,sM=new ye,ex=new Gt,Bu=new L,Up=new vn,nx=new Gt,Bp=new Xr,tc=class extends It{constructor(t,e){super(t,e),this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode=af,this.bindMatrix=new Gt,this.bindMatrixInverse=new Gt,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let t=this.geometry;this.boundingBox===null&&(this.boundingBox=new fn),this.boundingBox.makeEmpty();let e=t.getAttribute("position");for(let n=0;n<e.count;n++)this.getVertexPosition(n,Bu),this.boundingBox.expandByPoint(Bu)}computeBoundingSphere(){let t=this.geometry;this.boundingSphere===null&&(this.boundingSphere=new vn),this.boundingSphere.makeEmpty();let e=t.getAttribute("position");for(let n=0;n<e.count;n++)this.getVertexPosition(n,Bu),this.boundingSphere.expandByPoint(Bu)}copy(t,e){return super.copy(t,e),this.bindMode=t.bindMode,this.bindMatrix.copy(t.bindMatrix),this.bindMatrixInverse.copy(t.bindMatrixInverse),this.skeleton=t.skeleton,t.boundingBox!==null&&(this.boundingBox=t.boundingBox.clone()),t.boundingSphere!==null&&(this.boundingSphere=t.boundingSphere.clone()),this}raycast(t,e){let n=this.material,r=this.matrixWorld;n!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Up.copy(this.boundingSphere),Up.applyMatrix4(r),t.ray.intersectsSphere(Up)!==!1&&(nx.copy(r).invert(),Bp.copy(t.ray).applyMatrix4(nx),!(this.boundingBox!==null&&Bp.intersectsBox(this.boundingBox)===!1)&&this._computeIntersections(t,e,Bp)))}getVertexPosition(t,e){return super.getVertexPosition(t,e),this.applyBoneTransform(t,e),e}bind(t,e){this.skeleton=t,e===void 0&&(this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),e=this.matrixWorld),this.bindMatrix.copy(e),this.bindMatrixInverse.copy(e).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let t=new ye,e=this.geometry.attributes.skinWeight;for(let n=0,r=e.count;n<r;n++){t.fromBufferAttribute(e,n);let s=1/t.manhattanLength();s!==1/0?t.multiplyScalar(s):t.set(1,0,0,0),e.setXYZW(n,t.x,t.y,t.z,t.w)}}updateMatrixWorld(t){super.updateMatrixWorld(t),this.bindMode===af?this.bindMatrixInverse.copy(this.matrixWorld).invert():this.bindMode===Nm?this.bindMatrixInverse.copy(this.bindMatrix).invert():Rt("SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(t,e){let n=this.skeleton,r=this.geometry;Qg.fromBufferAttribute(r.attributes.skinIndex,t),tx.fromBufferAttribute(r.attributes.skinWeight,t),e.isVector4?(Cl.copy(e),e.set(0,0,0,0)):(Cl.set(...e,1),e.set(0,0,0)),Cl.applyMatrix4(this.bindMatrix);for(let s=0;s<4;s++){let o=tx.getComponent(s);if(o!==0){let a=Qg.getComponent(s);ex.multiplyMatrices(n.bones[a].matrixWorld,n.boneInverses[a]),e.addScaledVector(sM.copy(Cl).applyMatrix4(ex),o)}}return e.isVector4&&(e.w=Cl.w),e.applyMatrix4(this.bindMatrixInverse)}},ya=class extends Se{constructor(){super(),this.isBone=!0,this.type="Bone"}},Un=class extends an{constructor(t=null,e=1,n=1,r,s,o,a,l,c=Ke,h=Ke,u,f){super(null,o,a,l,c,h,r,s,u,f),this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},ix=new Gt,oM=new Gt,ec=class i{constructor(t=[],e=[]){this.uuid=Ci(),this.bones=t.slice(0),this.boneInverses=e,this.boneMatrices=null,this.boneTexture=null,this.init()}init(){let t=this.bones,e=this.boneInverses;if(this.boneMatrices=new Float32Array(t.length*16),e.length===0)this.calculateInverses();else if(t.length!==e.length){Rt("Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let n=0,r=this.bones.length;n<r;n++)this.boneInverses.push(new Gt)}}calculateInverses(){this.boneInverses.length=0;for(let t=0,e=this.bones.length;t<e;t++){let n=new Gt;this.bones[t]&&n.copy(this.bones[t].matrixWorld).invert(),this.boneInverses.push(n)}}pose(){for(let t=0,e=this.bones.length;t<e;t++){let n=this.bones[t];n&&n.matrixWorld.copy(this.boneInverses[t]).invert()}for(let t=0,e=this.bones.length;t<e;t++){let n=this.bones[t];n&&(n.parent&&n.parent.isBone?(n.matrix.copy(n.parent.matrixWorld).invert(),n.matrix.multiply(n.matrixWorld)):n.matrix.copy(n.matrixWorld),n.matrix.decompose(n.position,n.quaternion,n.scale))}}update(){let t=this.bones,e=this.boneInverses,n=this.boneMatrices,r=this.boneTexture;for(let s=0,o=t.length;s<o;s++){let a=t[s]?t[s].matrixWorld:oM;ix.multiplyMatrices(a,e[s]),ix.toArray(n,s*16)}r!==null&&(r.needsUpdate=!0)}clone(){return new i(this.bones,this.boneInverses)}computeBoneTexture(){let t=Math.sqrt(this.bones.length*4);t=Math.ceil(t/4)*4,t=Math.max(t,4);let e=new Float32Array(t*t*4);e.set(this.boneMatrices);let n=new Un(e,t,t,Mn,yn);return n.needsUpdate=!0,this.boneMatrices=e,this.boneTexture=n,this}getBoneByName(t){for(let e=0,n=this.bones.length;e<n;e++){let r=this.bones[e];if(r.name===t)return r}}dispose(){this.boneTexture!==null&&(this.boneTexture.dispose(),this.boneTexture=null)}fromJSON(t,e){this.uuid=t.uuid;for(let n=0,r=t.bones.length;n<r;n++){let s=t.bones[n],o=e[s];o===void 0&&(Rt("Skeleton: No bone found with UUID:",s),o=new ya),this.bones.push(o),this.boneInverses.push(new Gt().fromArray(t.boneInverses[n]))}return this.init(),this}toJSON(){let t={metadata:{version:4.7,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};t.uuid=this.uuid;let e=this.bones,n=this.boneInverses;for(let r=0,s=e.length;r<s;r++){let o=e[r];t.bones.push(o.uuid);let a=n[r];t.boneInverses.push(a.toArray())}return t}},ci=class extends le{constructor(t,e,n,r=1){super(t,e,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=r}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},ta=new Gt,rx=new Gt,Ou=[],sx=new fn,aM=new Gt,Il=new It,Ll=new vn,ar=class extends It{constructor(t,e,n){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new ci(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let r=0;r<n;r++)this.setMatrixAt(r,aM)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new fn),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,ta),sx.copy(t.boundingBox).applyMatrix4(ta),this.boundingBox.union(sx)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new vn),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,ta),Ll.copy(t.boundingSphere).applyMatrix4(ta),this.boundingSphere.union(Ll)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),t.morphTexture!==null&&(this.morphTexture=t.morphTexture.clone()),t.instanceColor!==null&&(this.instanceColor=t.instanceColor.clone()),this.count=t.count,t.boundingBox!==null&&(this.boundingBox=t.boundingBox.clone()),t.boundingSphere!==null&&(this.boundingSphere=t.boundingSphere.clone()),this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){let n=e.morphTargetInfluences,r=this.morphTexture.source.data.data,s=n.length+1,o=t*s+1;for(let a=0;a<n.length;a++)n[a]=r[o+a]}raycast(t,e){let n=this.matrixWorld,r=this.count;if(Il.geometry=this.geometry,Il.material=this.material,Il.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Ll.copy(this.boundingSphere),Ll.applyMatrix4(n),t.ray.intersectsSphere(Ll)!==!1))for(let s=0;s<r;s++){this.getMatrixAt(s,ta),rx.multiplyMatrices(n,ta),Il.matrixWorld=rx,Il.raycast(t,Ou);for(let o=0,a=Ou.length;o<a;o++){let l=Ou[o];l.instanceId=s,l.object=this,e.push(l)}Ou.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new ci(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){let n=e.morphTargetInfluences,r=n.length+1;this.morphTexture===null&&(this.morphTexture=new Un(new Float32Array(r*this.count),r,this.count,jc,yn));let s=this.morphTexture.source.data.data,o=0;for(let c=0;c<n.length;c++)o+=n[c];let a=this.geometry.morphTargetsRelative?1:1-o,l=r*t;return s[l]=a,s.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},ks=new vn,lM=new et(.5,.5),zu=new L,Sr=class{constructor(t=new ki,e=new ki,n=new ki,r=new ki,s=new ki,o=new ki){this.planes=[t,e,n,r,s,o]}set(t,e,n,r,s,o){let a=this.planes;return a[0].copy(t),a[1].copy(e),a[2].copy(n),a[3].copy(r),a[4].copy(s),a[5].copy(o),this}copy(t){let e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=_i,n=!1){let r=this.planes,s=t.elements,o=s[0],a=s[1],l=s[2],c=s[3],h=s[4],u=s[5],f=s[6],d=s[7],p=s[8],v=s[9],g=s[10],m=s[11],w=s[12],M=s[13],_=s[14],x=s[15];if(r[0].setComponents(c-o,d-h,m-p,x-w).normalize(),r[1].setComponents(c+o,d+h,m+p,x+w).normalize(),r[2].setComponents(c+a,d+u,m+v,x+M).normalize(),r[3].setComponents(c-a,d-u,m-v,x-M).normalize(),n)r[4].setComponents(l,f,g,_).normalize(),r[5].setComponents(c-l,d-f,m-g,x-_).normalize();else if(r[4].setComponents(c-l,d-f,m-g,x-_).normalize(),e===_i)r[5].setComponents(c+l,d+f,m+g,x+_).normalize();else if(e===ps)r[5].setComponents(l,f,g,_).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),ks.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),ks.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(ks)}intersectsSprite(t){ks.center.set(0,0,0);let e=lM.distanceTo(t.center);return ks.radius=.7071067811865476+e,ks.applyMatrix4(t.matrixWorld),this.intersectsSphere(ks)}intersectsSphere(t){let e=this.planes,n=t.center,r=-t.radius;for(let s=0;s<6;s++)if(e[s].distanceToPoint(n)<r)return!1;return!0}intersectsBox(t){let e=this.planes;for(let n=0;n<6;n++){let r=e[n];if(zu.x=r.normal.x>0?t.max.x:t.min.x,zu.y=r.normal.y>0?t.max.y:t.min.y,zu.z=r.normal.z>0?t.max.z:t.min.z,r.distanceToPoint(zu)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},ox=new Gt,nc=class i{constructor(){this.coordinateSystem=_i,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,n=this._frustums;for(let r=0;r<e.length;r++){let s=e[r];ox.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse),n[r]===void 0&&(n[r]=new Sr),n[r].setFromProjectionMatrix(ox,s.coordinateSystem,s.reversedDepth)}return this._count=e.length,this}intersectsObject(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,n=t._frustums;for(let r=0;r<t._count;r++)e[r]===void 0&&(e[r]=new Sr),e[r].copy(n[r]);return this._count=t._count,this}clone(){return new i().copy(this)}};function Op(i,t){return i-t}function cM(i,t){return i.z-t.z}function hM(i,t){return t.z-i.z}var jp=class{constructor(){this.index=0,this.pool=[],this.list=[]}push(t,e,n,r){let s=this.pool,o=this.list;this.index>=s.length&&s.push({start:-1,count:-1,z:-1,index:-1});let a=s[this.index];o.push(a),this.index++,a.start=t,a.count=e,a.z=n,a.index=r}reset(){this.list.length=0,this.index=0}},xi=new Gt,uM=new ot(1,1,1),fM=new Sr,dM=new nc,ku=new fn,Hs=new vn,Pl=new L,ax=new L,pM=new L,zp=new jp,Yn=new It,Hu=[];function mM(i,t,e=0){let n=t.itemSize;if(i.isInterleavedBufferAttribute||i.array.constructor!==t.array.constructor){let r=i.count;for(let s=0;s<r;s++)for(let o=0;o<n;o++)t.setComponent(s+e,o,i.getComponent(s,o))}else t.array.set(i.array,e*n);t.needsUpdate=!0}function Gs(i,t){if(i.constructor!==t.constructor){let e=Math.min(i.length,t.length);for(let n=0;n<e;n++)t[n]=i[n]}else{let e=Math.min(i.length,t.length);t.set(new i.constructor(i.buffer,0,e))}}var ic=class extends It{constructor(t,e,n=e*2,r){super(new Pt,r),this.isBatchedMesh=!0,this.perObjectFrustumCulled=!0,this.sortObjects=!0,this.boundingBox=null,this.boundingSphere=null,this.customSort=null,this._instanceInfo=[],this._geometryInfo=[],this._availableInstanceIds=[],this._availableGeometryIds=[],this._nextIndexStart=0,this._nextVertexStart=0,this._geometryCount=0,this._visibilityChanged=!0,this._geometryInitialized=!1,this._maxInstanceCount=t,this._maxVertexCount=e,this._maxIndexCount=n,this._multiDrawCounts=new Int32Array(t),this._multiDrawStarts=new Int32Array(t),this._multiDrawCount=0,this._multiDrawBytesPerElement=1,this._matricesTexture=null,this._indirectTexture=null,this._colorsTexture=null,this._initMatricesTexture(),this._initIndirectTexture()}get maxInstanceCount(){return this._maxInstanceCount}get instanceCount(){return this._instanceInfo.length-this._availableInstanceIds.length}get unusedVertexCount(){return this._maxVertexCount-this._nextVertexStart}get unusedIndexCount(){return this._maxIndexCount-this._nextIndexStart}_initMatricesTexture(){let t=Math.sqrt(this._maxInstanceCount*4);t=Math.ceil(t/4)*4,t=Math.max(t,4);let e=new Float32Array(t*t*4),n=new Un(e,t,t,Mn,yn);this._matricesTexture=n}_initIndirectTexture(){let t=Math.sqrt(this._maxInstanceCount);t=Math.ceil(t);let e=new Uint32Array(t*t),n=new Un(e,t,t,Za,Di);this._indirectTexture=n}_initColorsTexture(){let t=Math.sqrt(this._maxInstanceCount);t=Math.ceil(t);let e=new Float32Array(t*t*4).fill(1),n=new Un(e,t,t,Mn,yn);n.colorSpace=me.workingColorSpace,this._colorsTexture=n}_initializeGeometry(t){let e=this.geometry,n=this._maxVertexCount,r=this._maxIndexCount;if(this._geometryInitialized===!1){for(let s in t.attributes){let o=t.getAttribute(s),{array:a,itemSize:l,normalized:c}=o,h=new a.constructor(n*l),u=new le(h,l,c);e.setAttribute(s,u)}if(t.getIndex()!==null){let s=n>65535?new Uint32Array(r):new Uint16Array(r);e.setIndex(new le(s,1))}this._geometryInitialized=!0}}_validateGeometry(t){let e=this.geometry;if(!!t.getIndex()!=!!e.getIndex())throw new Error('THREE.BatchedMesh: All geometries must consistently have "index".');for(let n in e.attributes){if(!t.hasAttribute(n))throw new Error(`THREE.BatchedMesh: Added geometry missing "${n}". All geometries must have consistent attributes.`);let r=t.getAttribute(n),s=e.getAttribute(n);if(r.itemSize!==s.itemSize||r.normalized!==s.normalized)throw new Error("THREE.BatchedMesh: All attributes must have a consistent itemSize and normalized value.")}}validateInstanceId(t){let e=this._instanceInfo;if(t<0||t>=e.length||e[t].active===!1)throw new Error(`THREE.BatchedMesh: Invalid instanceId ${t}. Instance is either out of range or has been deleted.`)}validateGeometryId(t){let e=this._geometryInfo;if(t<0||t>=e.length||e[t].active===!1)throw new Error(`THREE.BatchedMesh: Invalid geometryId ${t}. Geometry is either out of range or has been deleted.`)}setCustomSort(t){return this.customSort=t,this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new fn);let t=this.boundingBox,e=this._instanceInfo;t.makeEmpty();for(let n=0,r=e.length;n<r;n++){if(e[n].active===!1)continue;let s=e[n].geometryIndex;this.getMatrixAt(n,xi),this.getBoundingBoxAt(s,ku).applyMatrix4(xi),t.union(ku)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new vn);let t=this.boundingSphere,e=this._instanceInfo;t.makeEmpty();for(let n=0,r=e.length;n<r;n++){if(e[n].active===!1)continue;let s=e[n].geometryIndex;this.getMatrixAt(n,xi),this.getBoundingSphereAt(s,Hs).applyMatrix4(xi),t.union(Hs)}}addInstance(t){if(this._instanceInfo.length>=this.maxInstanceCount&&this._availableInstanceIds.length===0)throw new Error("THREE.BatchedMesh: Maximum item count reached.");let n={visible:!0,active:!0,geometryIndex:t},r=null;this._availableInstanceIds.length>0?(this._availableInstanceIds.sort(Op),r=this._availableInstanceIds.shift(),this._instanceInfo[r]=n):(r=this._instanceInfo.length,this._instanceInfo.push(n));let s=this._matricesTexture;xi.identity().toArray(s.image.data,r*16),s.needsUpdate=!0;let o=this._colorsTexture;return o&&(uM.toArray(o.image.data,r*4),o.needsUpdate=!0),this._visibilityChanged=!0,r}addGeometry(t,e=-1,n=-1){this._initializeGeometry(t),this._validateGeometry(t);let r={vertexStart:-1,vertexCount:-1,reservedVertexCount:-1,indexStart:-1,indexCount:-1,reservedIndexCount:-1,start:-1,count:-1,boundingBox:null,boundingSphere:null,active:!0},s=this._geometryInfo;r.vertexStart=this._nextVertexStart,r.reservedVertexCount=e===-1?t.getAttribute("position").count:e;let o=t.getIndex();if(o!==null&&(r.indexStart=this._nextIndexStart,r.reservedIndexCount=n===-1?o.count:n),r.indexStart!==-1&&r.indexStart+r.reservedIndexCount>this._maxIndexCount||r.vertexStart+r.reservedVertexCount>this._maxVertexCount)throw new Error("THREE.BatchedMesh: Reserved space request exceeds the maximum buffer size.");let l;return this._availableGeometryIds.length>0?(this._availableGeometryIds.sort(Op),l=this._availableGeometryIds.shift(),s[l]=r):(l=this._geometryCount,this._geometryCount++,s.push(r)),this.setGeometryAt(l,t),this._nextIndexStart=r.indexStart+r.reservedIndexCount,this._nextVertexStart=r.vertexStart+r.reservedVertexCount,l}setGeometryAt(t,e){if(t>=this._geometryCount)throw new Error("THREE.BatchedMesh: Maximum geometry count reached.");this._validateGeometry(e);let n=this.geometry,r=n.getIndex()!==null,s=n.getIndex(),o=e.getIndex(),a=this._geometryInfo[t];if(r&&o.count>a.reservedIndexCount||e.attributes.position.count>a.reservedVertexCount)throw new Error("THREE.BatchedMesh: Reserved space not large enough for provided geometry.");let l=a.vertexStart,c=a.reservedVertexCount;a.vertexCount=e.getAttribute("position").count;for(let h in n.attributes){let u=e.getAttribute(h),f=n.getAttribute(h);mM(u,f,l);let d=u.itemSize;for(let p=u.count,v=c;p<v;p++){let g=l+p;for(let m=0;m<d;m++)f.setComponent(g,m,0)}f.needsUpdate=!0,f.addUpdateRange(l*d,c*d)}if(r){let h=a.indexStart,u=a.reservedIndexCount;a.indexCount=e.getIndex().count;for(let f=0;f<o.count;f++)s.setX(h+f,l+o.getX(f));for(let f=o.count,d=u;f<d;f++)s.setX(h+f,l);s.needsUpdate=!0,s.addUpdateRange(h,a.reservedIndexCount)}return a.start=r?a.indexStart:a.vertexStart,a.count=r?a.indexCount:a.vertexCount,a.boundingBox=null,e.boundingBox!==null&&(a.boundingBox=e.boundingBox.clone()),a.boundingSphere=null,e.boundingSphere!==null&&(a.boundingSphere=e.boundingSphere.clone()),this._visibilityChanged=!0,t}deleteGeometry(t){let e=this._geometryInfo;if(t>=e.length||e[t].active===!1)return this;let n=this._instanceInfo;for(let r=0,s=n.length;r<s;r++)n[r].active&&n[r].geometryIndex===t&&this.deleteInstance(r);return e[t].active=!1,this._availableGeometryIds.push(t),this._visibilityChanged=!0,this}deleteInstance(t){return this.validateInstanceId(t),this._instanceInfo[t].active=!1,this._availableInstanceIds.push(t),this._visibilityChanged=!0,this}optimize(){let t=0,e=0,n=this._geometryInfo,r=n.map((o,a)=>a).sort((o,a)=>n[o].vertexStart-n[a].vertexStart),s=this.geometry;for(let o=0,a=n.length;o<a;o++){let l=r[o],c=n[l];if(c.active!==!1){if(s.index!==null){if(c.indexStart!==e){let{indexStart:h,vertexStart:u,reservedIndexCount:f}=c,d=s.index,p=d.array,v=t-u;for(let g=h;g<h+f;g++)p[g]=p[g]+v;d.array.copyWithin(e,h,h+f),d.addUpdateRange(e,f),d.needsUpdate=!0,c.indexStart=e}e+=c.reservedIndexCount}if(c.vertexStart!==t){let{vertexStart:h,reservedVertexCount:u}=c,f=s.attributes;for(let d in f){let p=f[d],{array:v,itemSize:g}=p;v.copyWithin(t*g,h*g,(h+u)*g),p.addUpdateRange(t*g,u*g),p.needsUpdate=!0}c.vertexStart=t}t+=c.reservedVertexCount,c.start=s.index?c.indexStart:c.vertexStart}}return this._nextIndexStart=e,this._nextVertexStart=t,this._visibilityChanged=!0,this}getBoundingBoxAt(t,e){if(t>=this._geometryCount)return null;let n=this.geometry,r=this._geometryInfo[t];if(r.boundingBox===null){let s=new fn,o=n.index,a=n.attributes.position;for(let l=r.start,c=r.start+r.count;l<c;l++){let h=l;o&&(h=o.getX(h)),s.expandByPoint(Pl.fromBufferAttribute(a,h))}r.boundingBox=s}return e.copy(r.boundingBox),e}getBoundingSphereAt(t,e){if(t>=this._geometryCount)return null;let n=this.geometry,r=this._geometryInfo[t];if(r.boundingSphere===null){let s=new vn;this.getBoundingBoxAt(t,ku),ku.getCenter(s.center);let o=n.index,a=n.attributes.position,l=0;for(let c=r.start,h=r.start+r.count;c<h;c++){let u=c;o&&(u=o.getX(u)),Pl.fromBufferAttribute(a,u),l=Math.max(l,s.center.distanceToSquared(Pl))}s.radius=Math.sqrt(l),r.boundingSphere=s}return e.copy(r.boundingSphere),e}setMatrixAt(t,e){this.validateInstanceId(t);let n=this._matricesTexture,r=this._matricesTexture.image.data;return e.toArray(r,t*16),n.needsUpdate=!0,this}getMatrixAt(t,e){return this.validateInstanceId(t),e.fromArray(this._matricesTexture.image.data,t*16)}setColorAt(t,e){return this.validateInstanceId(t),this._colorsTexture===null&&this._initColorsTexture(),e.toArray(this._colorsTexture.image.data,t*4),this._colorsTexture.needsUpdate=!0,this}getColorAt(t,e){return this.validateInstanceId(t),this._colorsTexture===null?e.isVector4?e.set(1,1,1,1):e.setRGB(1,1,1):e.fromArray(this._colorsTexture.image.data,t*4)}setVisibleAt(t,e){return this.validateInstanceId(t),this._instanceInfo[t].visible===e?this:(this._instanceInfo[t].visible=e,this._visibilityChanged=!0,this)}getVisibleAt(t){return this.validateInstanceId(t),this._instanceInfo[t].visible}setGeometryIdAt(t,e){return this.validateInstanceId(t),this.validateGeometryId(e),this._instanceInfo[t].geometryIndex=e,this._visibilityChanged=!0,this}getGeometryIdAt(t){return this.validateInstanceId(t),this._instanceInfo[t].geometryIndex}getGeometryRangeAt(t,e={}){this.validateGeometryId(t);let n=this._geometryInfo[t];return e.vertexStart=n.vertexStart,e.vertexCount=n.vertexCount,e.reservedVertexCount=n.reservedVertexCount,e.indexStart=n.indexStart,e.indexCount=n.indexCount,e.reservedIndexCount=n.reservedIndexCount,e.start=n.start,e.count=n.count,e}setInstanceCount(t){let e=this._availableInstanceIds,n=this._instanceInfo;for(e.sort(Op);e[e.length-1]===n.length-1;)n.pop(),e.pop();if(t<n.length)throw new Error(`THREE.BatchedMesh: Instance ids outside the range ${t} are being used. Cannot shrink instance count.`);let r=new Int32Array(t),s=new Int32Array(t);Gs(this._multiDrawCounts,r),Gs(this._multiDrawStarts,s),this._multiDrawCounts=r,this._multiDrawStarts=s,this._maxInstanceCount=t;let o=this._indirectTexture,a=this._matricesTexture,l=this._colorsTexture;o.dispose(),this._initIndirectTexture(),Gs(o.image.data,this._indirectTexture.image.data),a.dispose(),this._initMatricesTexture(),Gs(a.image.data,this._matricesTexture.image.data),l&&(l.dispose(),this._initColorsTexture(),Gs(l.image.data,this._colorsTexture.image.data))}setGeometrySize(t,e){let n=[...this._geometryInfo].filter(a=>a.active);if(Math.max(...n.map(a=>a.vertexStart+a.reservedVertexCount))>t)throw new Error(`THREE.BatchedMesh: Geometry vertex values are being used outside the range ${e}. Cannot shrink further.`);if(this.geometry.index&&Math.max(...n.map(l=>l.indexStart+l.reservedIndexCount))>e)throw new Error(`THREE.BatchedMesh: Geometry index values are being used outside the range ${e}. Cannot shrink further.`);let s=this.geometry;s.dispose(),this._maxVertexCount=t,this._maxIndexCount=e,this._geometryInitialized&&(this._geometryInitialized=!1,this.geometry=new Pt,this._initializeGeometry(s));let o=this.geometry;s.index&&Gs(s.index.array,o.index.array);for(let a in s.attributes)Gs(s.attributes[a].array,o.attributes[a].array)}raycast(t,e){let n=this._instanceInfo,r=this._geometryInfo,s=this.matrixWorld,o=this.geometry;Yn.material=this.material,Yn.geometry.index=o.index,Yn.geometry.attributes=o.attributes,Yn.geometry.boundingBox===null&&(Yn.geometry.boundingBox=new fn),Yn.geometry.boundingSphere===null&&(Yn.geometry.boundingSphere=new vn);for(let a=0,l=n.length;a<l;a++){if(!n[a].visible||!n[a].active)continue;let c=n[a].geometryIndex,h=r[c];Yn.geometry.setDrawRange(h.start,h.count),this.getMatrixAt(a,Yn.matrixWorld).premultiply(s),this.getBoundingBoxAt(c,Yn.geometry.boundingBox),this.getBoundingSphereAt(c,Yn.geometry.boundingSphere),Yn.raycast(t,Hu);for(let u=0,f=Hu.length;u<f;u++){let d=Hu[u];d.object=this,d.batchId=a,e.push(d)}Hu.length=0}Yn.material=null,Yn.geometry.index=null,Yn.geometry.attributes={},Yn.geometry.setDrawRange(0,1/0)}copy(t){return super.copy(t),this.geometry=t.geometry.clone(),this.perObjectFrustumCulled=t.perObjectFrustumCulled,this.sortObjects=t.sortObjects,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this._geometryInfo=t._geometryInfo.map(e=>({...e,boundingBox:e.boundingBox!==null?e.boundingBox.clone():null,boundingSphere:e.boundingSphere!==null?e.boundingSphere.clone():null})),this._instanceInfo=t._instanceInfo.map(e=>({...e})),this._availableInstanceIds=t._availableInstanceIds.slice(),this._availableGeometryIds=t._availableGeometryIds.slice(),this._nextIndexStart=t._nextIndexStart,this._nextVertexStart=t._nextVertexStart,this._geometryCount=t._geometryCount,this._maxInstanceCount=t._maxInstanceCount,this._maxVertexCount=t._maxVertexCount,this._maxIndexCount=t._maxIndexCount,this._geometryInitialized=t._geometryInitialized,this._multiDrawCounts=t._multiDrawCounts.slice(),this._multiDrawStarts=t._multiDrawStarts.slice(),this._multiDrawBytesPerElement=t._multiDrawBytesPerElement,this._indirectTexture=t._indirectTexture.clone(),this._indirectTexture.image.data=this._indirectTexture.image.data.slice(),this._matricesTexture=t._matricesTexture.clone(),this._matricesTexture.image.data=this._matricesTexture.image.data.slice(),this._colorsTexture!==null&&(this._colorsTexture=t._colorsTexture.clone(),this._colorsTexture.image.data=this._colorsTexture.image.data.slice()),this}dispose(){super.dispose(),this.geometry.dispose(),this._matricesTexture.dispose(),this._matricesTexture=null,this._indirectTexture.dispose(),this._indirectTexture=null,this._colorsTexture!==null&&(this._colorsTexture.dispose(),this._colorsTexture=null)}onBeforeRender(t,e,n,r,s){if(!this._visibilityChanged&&!this.perObjectFrustumCulled&&!this.sortObjects)return;let o=r.getIndex(),a=o===null?1:o.array.BYTES_PER_ELEMENT,l=1;s.wireframe&&(l=2,a=r.attributes.position.count>65535?4:2);let c=this._instanceInfo,h=this._multiDrawStarts,u=this._multiDrawCounts,f=this._geometryInfo,d=this.perObjectFrustumCulled,p=this._indirectTexture,v=p.image.data,g=n.isArrayCamera?dM:fM;d&&(n.isArrayCamera?g.setFromArrayCamera(n):(xi.multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse).multiply(this.matrixWorld),g.setFromProjectionMatrix(xi,n.coordinateSystem,n.reversedDepth)));let m=0;if(this.sortObjects){xi.copy(this.matrixWorld).invert(),Pl.setFromMatrixPosition(n.matrixWorld).applyMatrix4(xi),ax.set(0,0,-1).transformDirection(n.matrixWorld).transformDirection(xi);for(let _=0,x=c.length;_<x;_++)if(c[_].visible&&c[_].active){let b=c[_].geometryIndex;this.getMatrixAt(_,xi),this.getBoundingSphereAt(b,Hs).applyMatrix4(xi);let S=!1;if(d&&(S=!g.intersectsSphere(Hs)),!S){let y=f[b],T=pM.subVectors(Hs.center,Pl).dot(ax);zp.push(y.start,y.count,T,_)}}let w=zp.list,M=this.customSort;M===null?w.sort(s.transparent?hM:cM):M.call(this,w,n);for(let _=0,x=w.length;_<x;_++){let b=w[_];h[m]=b.start*a*l,u[m]=b.count*l,v[m]=b.index,m++}zp.reset()}else for(let w=0,M=c.length;w<M;w++)if(c[w].visible&&c[w].active){let _=c[w].geometryIndex,x=!1;if(d&&(this.getMatrixAt(w,xi),this.getBoundingSphereAt(_,Hs).applyMatrix4(xi),x=!g.intersectsSphere(Hs)),!x){let b=f[_];h[m]=b.start*a*l,u[m]=b.count*l,v[m]=w,m++}}p.needsUpdate=!0,this._multiDrawCount=m,this._multiDrawBytesPerElement=a,this._visibilityChanged=!1}onBeforeShadow(t,e,n,r,s,o){this.onBeforeRender(t,null,r,s,o)}},Dn=class extends Sn{constructor(t){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new ot(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.linewidth=t.linewidth,this.linecap=t.linecap,this.linejoin=t.linejoin,this.fog=t.fog,this}},xf=new L,vf=new L,lx=new Gt,Dl=new Xr,Gu=new vn,kp=new L,cx=new L,lr=class extends Se{constructor(t=new Pt,e=new Dn){super(),this.isLine=!0,this.type="Line",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,n=[0];for(let r=1,s=e.count;r<s;r++)xf.fromBufferAttribute(e,r-1),vf.fromBufferAttribute(e,r),n[r]=n[r-1],n[r]+=xf.distanceTo(vf);t.setAttribute("lineDistance",new ct(n,1))}else Rt("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,r=this.matrixWorld,s=t.params.Line.threshold,o=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Gu.copy(n.boundingSphere),Gu.applyMatrix4(r),Gu.radius+=s,t.ray.intersectsSphere(Gu)===!1)return;lx.copy(r).invert(),Dl.copy(t.ray).applyMatrix4(lx);let a=s/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=this.isLineSegments?2:1,h=n.index,f=n.attributes.position;if(h!==null){let d=Math.max(0,o.start),p=Math.min(h.count,o.start+o.count);for(let v=d,g=p-1;v<g;v+=c){let m=h.getX(v),w=h.getX(v+1),M=Vu(this,t,Dl,l,m,w,v);M&&e.push(M)}if(this.isLineLoop){let v=h.getX(p-1),g=h.getX(d),m=Vu(this,t,Dl,l,v,g,p-1);m&&e.push(m)}}else{let d=Math.max(0,o.start),p=Math.min(f.count,o.start+o.count);for(let v=d,g=p-1;v<g;v+=c){let m=Vu(this,t,Dl,l,v,v+1,v);m&&e.push(m)}if(this.isLineLoop){let v=Vu(this,t,Dl,l,p-1,d,p-1);v&&e.push(v)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let r=e[n[0]];if(r!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,o=r.length;s<o;s++){let a=r[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}};function Vu(i,t,e,n,r,s,o){let a=i.geometry.attributes.position;if(xf.fromBufferAttribute(a,r),vf.fromBufferAttribute(a,s),e.distanceSqToSegment(xf,vf,kp,cx)>n)return;kp.applyMatrix4(i.matrixWorld);let c=t.ray.origin.distanceTo(kp);if(!(c<t.near||c>t.far))return{distance:c,point:cx.clone().applyMatrix4(i.matrixWorld),index:o,face:null,faceIndex:null,barycoord:null,object:i}}var hx=new L,ux=new L,Ii=class extends lr{constructor(t,e){super(t,e),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,n=[];for(let r=0,s=e.count;r<s;r+=2)hx.fromBufferAttribute(e,r),ux.fromBufferAttribute(e,r+1),n[r]=r===0?0:n[r-1],n[r+1]=n[r]+hx.distanceTo(ux);t.setAttribute("lineDistance",new ct(n,1))}else Rt("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}},rc=class extends lr{constructor(t,e){super(t,e),this.isLineLoop=!0,this.type="LineLoop"}},Ma=class extends Sn{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new ot(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},fx=new Gt,Qp=new Xr,Wu=new vn,Xu=new L,no=class extends Se{constructor(t=new Pt,e=new Ma){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,r=this.matrixWorld,s=t.params.Points.threshold,o=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Wu.copy(n.boundingSphere),Wu.applyMatrix4(r),Wu.radius+=s,t.ray.intersectsSphere(Wu)===!1)return;fx.copy(r).invert(),Qp.copy(t.ray).applyMatrix4(fx);let a=s/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=n.index,u=n.attributes.position;if(c!==null){let f=Math.max(0,o.start),d=Math.min(c.count,o.start+o.count);for(let p=f,v=d;p<v;p++){let g=c.getX(p);Xu.fromBufferAttribute(u,g),dx(Xu,g,l,r,t,e,this)}}else{let f=Math.max(0,o.start),d=Math.min(u.count,o.start+o.count);for(let p=f,v=d;p<v;p++)Xu.fromBufferAttribute(u,p),dx(Xu,p,l,r,t,e,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let r=e[n[0]];if(r!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,o=r.length;s<o;s++){let a=r[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}};function dx(i,t,e,n,r,s,o){let a=Qp.distanceSqToPoint(i);if(a<e){let l=new L;Qp.closestPointToPoint(i,l),l.applyMatrix4(n);let c=r.ray.origin.distanceTo(l);if(c<r.near||c>r.far)return;s.push({distance:c,distanceToRay:Math.sqrt(a),point:l,index:t,face:null,faceIndex:null,barycoord:null,object:o})}}var sc=class extends an{constructor(t,e,n,r,s=be,o=be,a,l,c){super(t,e,n,r,s,o,a,l,c),this.isVideoTexture=!0,this.generateMipmaps=!1,this._requestVideoFrameCallbackId=0;let h=this;function u(){h.needsUpdate=!0,h._requestVideoFrameCallbackId=t.requestVideoFrameCallback(u)}"requestVideoFrameCallback"in t&&(this._requestVideoFrameCallbackId=t.requestVideoFrameCallback(u))}clone(){return new this.constructor(this.image).copy(this)}update(){let t=this.image;"requestVideoFrameCallback"in t===!1&&t.readyState>=t.HAVE_CURRENT_DATA&&(this.needsUpdate=!0)}dispose(){this._requestVideoFrameCallbackId!==0&&(this.source.data.cancelVideoFrameCallback(this._requestVideoFrameCallbackId),this._requestVideoFrameCallbackId=0),super.dispose()}},_f=class extends sc{constructor(t,e,n,r,s,o,a,l){super({},t,e,n,r,s,o,a,l),this.isVideoFrameTexture=!0}update(){}clone(){return new this.constructor().copy(this)}setFrame(t){this.image=t,this.needsUpdate=!0}},yf=class extends an{constructor(t,e){super({width:t,height:e}),this.isFramebufferTexture=!0,this.magFilter=Ke,this.minFilter=Ke,this.generateMipmaps=!1,this.needsUpdate=!0}},io=class extends an{constructor(t,e,n,r,s,o,a,l,c,h,u,f){super(null,o,a,l,c,h,r,s,u,f),this.isCompressedTexture=!0,this.image={width:e,height:n},this.mipmaps=t,this.flipY=!1,this.generateMipmaps=!1}},Mf=class extends io{constructor(t,e,n,r,s,o){super(t,e,n,s,o),this.isCompressedArrayTexture=!0,this.image.depth=r,this.wrapR=li,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}},bf=class extends io{constructor(t,e,n){super(void 0,t[0].width,t[0].height,e,n,fr),this.isCompressedCubeTexture=!0,this.isCubeTexture=!0,this.image=t}},xs=class extends an{constructor(t=[],e=fr,n,r,s,o,a,l,c,h){super(t,e,n,r,s,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},En=class extends an{constructor(t,e,n,r,s,o,a,l,c){super(t,e,n,r,s,o,a,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},Sf=class extends an{constructor(t,e,n,r,s,o,a,l,c){super(t,e,n,r,s,o,a,l,c),this.isHTMLTexture=!0,this.generateMipmaps=!1,this.needsUpdate=!0;let h=t?t.parentNode:null;h!==null&&"requestPaint"in h&&(h.onpaint=()=>{this.needsUpdate=!0},h.requestPaint())}dispose(){let t=this.image?this.image.parentNode:null;t!==null&&"onpaint"in t&&(t.onpaint=null),super.dispose()}},cr=class extends an{constructor(t,e,n=Di,r,s,o,a=Ke,l=Ke,c,h=sr,u=1){if(h!==sr&&h!==jr)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let f={width:t,height:e,depth:u};super(f,r,s,o,a,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new Hi(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},oc=class extends cr{constructor(t,e=Di,n=fr,r,s,o=Ke,a=Ke,l,c=sr){let h={width:t,height:t,depth:1},u=[h,h,h,h,h,h];super(t,t,e,n,r,s,o,a,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},ba=class extends an{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},Xe=class i extends Pt{constructor(t=1,e=1,n=1,r=1,s=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:r,heightSegments:s,depthSegments:o};let a=this;r=Math.floor(r),s=Math.floor(s),o=Math.floor(o);let l=[],c=[],h=[],u=[],f=0,d=0;p("z","y","x",-1,-1,n,e,t,o,s,0),p("z","y","x",1,-1,n,e,-t,o,s,1),p("x","z","y",1,1,t,n,e,r,o,2),p("x","z","y",1,-1,t,n,-e,r,o,3),p("x","y","z",1,-1,t,e,n,r,s,4),p("x","y","z",-1,-1,t,e,-n,r,s,5),this.setIndex(l),this.setAttribute("position",new ct(c,3)),this.setAttribute("normal",new ct(h,3)),this.setAttribute("uv",new ct(u,2));function p(v,g,m,w,M,_,x,b,S,y,T){let A=_/S,P=x/y,N=_/2,U=x/2,D=b/2,O=S+1,q=y+1,W=0,tt=0,Z=new L;for(let at=0;at<q;at++){let lt=at*P-U;for(let Bt=0;Bt<O;Bt++){let Ct=Bt*A-N;Z[v]=Ct*w,Z[g]=lt*M,Z[m]=D,c.push(Z.x,Z.y,Z.z),Z[v]=0,Z[g]=0,Z[m]=b>0?1:-1,h.push(Z.x,Z.y,Z.z),u.push(Bt/S),u.push(1-at/y),W+=1}}for(let at=0;at<y;at++)for(let lt=0;lt<S;lt++){let Bt=f+lt+O*at,Ct=f+lt+O*(at+1),ae=f+(lt+1)+O*(at+1),ie=f+(lt+1)+O*at;l.push(Bt,Ct,ie),l.push(Ct,ae,ie),tt+=6}a.addGroup(d,tt,T),d+=tt,f+=W}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},ro=class i extends Pt{constructor(t=1,e=1,n=4,r=8,s=1){super(),this.type="CapsuleGeometry",this.parameters={radius:t,height:e,capSegments:n,radialSegments:r,heightSegments:s},e=Math.max(0,e),n=Math.max(1,Math.floor(n)),r=Math.max(3,Math.floor(r)),s=Math.max(1,Math.floor(s));let o=[],a=[],l=[],c=[],h=e/2,u=Math.PI/2*t,f=e,d=2*u+f,p=n*2+s,v=r+1,g=new L,m=new L;for(let w=0;w<=p;w++){let M=0,_=0,x=0,b=0;if(w<=n){let T=w/n,A=T*Math.PI/2;_=-h-t*Math.cos(A),x=t*Math.sin(A),b=-t*Math.cos(A),M=T*u}else if(w<=n+s){let T=(w-n)/s;_=-h+T*e,x=t,b=0,M=u+T*f}else{let T=(w-n-s)/n,A=T*Math.PI/2;_=h+t*Math.sin(A),x=t*Math.cos(A),b=t*Math.sin(A),M=u+f+T*u}let S=Math.max(0,Math.min(1,M/d)),y=0;w===0?y=.5/r:w===p&&(y=-.5/r);for(let T=0;T<=r;T++){let A=T/r,P=A*Math.PI*2,N=Math.sin(P),U=Math.cos(P);m.x=-x*U,m.y=_,m.z=x*N,a.push(m.x,m.y,m.z),g.set(-x*U,b,x*N),g.normalize(),l.push(g.x,g.y,g.z),c.push(A+y,S)}if(w>0){let T=(w-1)*v;for(let A=0;A<r;A++){let P=T+A,N=T+A+1,U=w*v+A,D=w*v+A+1;o.push(P,N,U),o.push(N,D,U)}}}this.setIndex(o),this.setAttribute("position",new ct(a,3)),this.setAttribute("normal",new ct(l,3)),this.setAttribute("uv",new ct(c,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.height,t.capSegments,t.radialSegments,t.heightSegments)}},qr=class i extends Pt{constructor(t=1,e=32,n=0,r=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:t,segments:e,thetaStart:n,thetaLength:r},e=Math.max(3,e);let s=[],o=[],a=[],l=[],c=new L,h=new et;o.push(0,0,0),a.push(0,0,1),l.push(.5,.5);for(let u=0,f=3;u<=e;u++,f+=3){let d=n+u/e*r;c.x=t*Math.cos(d),c.y=t*Math.sin(d),o.push(c.x,c.y,c.z),a.push(0,0,1),h.x=(o[f]/t+1)/2,h.y=(o[f+1]/t+1)/2,l.push(h.x,h.y)}for(let u=1;u<=e;u++)s.push(u,u+1,0);this.setIndex(s),this.setAttribute("position",new ct(o,3)),this.setAttribute("normal",new ct(a,3)),this.setAttribute("uv",new ct(l,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.segments,t.thetaStart,t.thetaLength)}},$e=class i extends Pt{constructor(t=1,e=1,n=1,r=32,s=1,o=!1,a=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:n,radialSegments:r,heightSegments:s,openEnded:o,thetaStart:a,thetaLength:l};let c=this;r=Math.floor(r),s=Math.floor(s);let h=[],u=[],f=[],d=[],p=0,v=[],g=n/2,m=0;w(),o===!1&&(t>0&&M(!0),e>0&&M(!1)),this.setIndex(h),this.setAttribute("position",new ct(u,3)),this.setAttribute("normal",new ct(f,3)),this.setAttribute("uv",new ct(d,2));function w(){let _=new L,x=new L,b=0,S=(e-t)/n;for(let y=0;y<=s;y++){let T=[],A=y/s,P=A*(e-t)+t;for(let N=0;N<=r;N++){let U=N/r,D=U*l+a,O=Math.sin(D),q=Math.cos(D);x.x=P*O,x.y=-A*n+g,x.z=P*q,u.push(x.x,x.y,x.z),_.set(O,S,q).normalize(),f.push(_.x,_.y,_.z),d.push(U,1-A),T.push(p++)}v.push(T)}for(let y=0;y<r;y++)for(let T=0;T<s;T++){let A=v[T][y],P=v[T+1][y],N=v[T+1][y+1],U=v[T][y+1];(t>0||T!==0)&&(h.push(A,P,U),b+=3),(e>0||T!==s-1)&&(h.push(P,N,U),b+=3)}c.addGroup(m,b,0),m+=b}function M(_){let x=p,b=new et,S=new L,y=0,T=_===!0?t:e,A=_===!0?1:-1;for(let N=1;N<=r;N++)u.push(0,g*A,0),f.push(0,A,0),d.push(.5,.5),p++;let P=p;for(let N=0;N<=r;N++){let D=N/r*l+a,O=Math.cos(D),q=Math.sin(D);S.x=T*q,S.y=g*A,S.z=T*O,u.push(S.x,S.y,S.z),f.push(0,A,0),b.x=O*.5+.5,b.y=q*.5*A+.5,d.push(b.x,b.y),p++}for(let N=0;N<r;N++){let U=x+N,D=P+N;_===!0?h.push(D,D+1,U):h.push(D+1,D,U),y+=3}c.addGroup(m,y,_===!0?1:2),m+=y}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},hi=class i extends $e{constructor(t=1,e=1,n=32,r=1,s=!1,o=0,a=Math.PI*2){super(0,t,e,n,r,s,o,a),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:n,heightSegments:r,openEnded:s,thetaStart:o,thetaLength:a}}static fromJSON(t){return new i(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},Yr=class i extends Pt{constructor(t=[],e=[],n=1,r=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:n,detail:r};let s=[],o=[];a(r),c(n),h(),this.setAttribute("position",new ct(s,3)),this.setAttribute("normal",new ct(s.slice(),3)),this.setAttribute("uv",new ct(o,2)),r===0?this.computeVertexNormals():this.normalizeNormals();function a(w){let M=new L,_=new L,x=new L;for(let b=0;b<e.length;b+=3)d(e[b+0],M),d(e[b+1],_),d(e[b+2],x),l(M,_,x,w)}function l(w,M,_,x){let b=x+1,S=[];for(let y=0;y<=b;y++){S[y]=[];let T=w.clone().lerp(_,y/b),A=M.clone().lerp(_,y/b),P=b-y;for(let N=0;N<=P;N++)N===0&&y===b?S[y][N]=T:S[y][N]=T.clone().lerp(A,N/P)}for(let y=0;y<b;y++)for(let T=0;T<2*(b-y)-1;T++){let A=Math.floor(T/2);T%2===0?(f(S[y][A+1]),f(S[y+1][A]),f(S[y][A])):(f(S[y][A+1]),f(S[y+1][A+1]),f(S[y+1][A]))}}function c(w){let M=new L;for(let _=0;_<s.length;_+=3)M.x=s[_+0],M.y=s[_+1],M.z=s[_+2],M.normalize().multiplyScalar(w),s[_+0]=M.x,s[_+1]=M.y,s[_+2]=M.z}function h(){let w=new L;for(let M=0;M<s.length;M+=3){w.x=s[M+0],w.y=s[M+1],w.z=s[M+2];let _=g(w)/2/Math.PI+.5,x=m(w)/Math.PI+.5;o.push(_,1-x)}p(),u()}function u(){for(let w=0;w<o.length;w+=6){let M=o[w+0],_=o[w+2],x=o[w+4],b=Math.max(M,_,x),S=Math.min(M,_,x);b>.9&&S<.1&&(M<.2&&(o[w+0]+=1),_<.2&&(o[w+2]+=1),x<.2&&(o[w+4]+=1))}}function f(w){s.push(w.x,w.y,w.z)}function d(w,M){let _=w*3;M.x=t[_+0],M.y=t[_+1],M.z=t[_+2]}function p(){let w=new L,M=new L,_=new L,x=new L,b=new et,S=new et,y=new et;for(let T=0,A=0;T<s.length;T+=9,A+=6){w.set(s[T+0],s[T+1],s[T+2]),M.set(s[T+3],s[T+4],s[T+5]),_.set(s[T+6],s[T+7],s[T+8]),b.set(o[A+0],o[A+1]),S.set(o[A+2],o[A+3]),y.set(o[A+4],o[A+5]),x.copy(w).add(M).add(_).divideScalar(3);let P=g(x);v(b,A+0,w,P),v(S,A+2,M,P),v(y,A+4,_,P)}}function v(w,M,_,x){x<0&&w.x===1&&(o[M]=w.x-1),_.x===0&&_.z===0&&(o[M]=x/2/Math.PI+.5)}function g(w){return Math.atan2(w.z,-w.x)}function m(w){return Math.atan2(-w.y,Math.sqrt(w.x*w.x+w.z*w.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.vertices,t.indices,t.radius,t.detail)}},ac=class i extends Yr{constructor(t=1,e=0){let n=(1+Math.sqrt(5))/2,r=1/n,s=[-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-r,-n,0,-r,n,0,r,-n,0,r,n,-r,-n,0,-r,n,0,r,-n,0,r,n,0,-n,0,-r,n,0,-r,-n,0,r,n,0,r],o=[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9];super(s,o,t,e),this.type="DodecahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}},qu=new L,Yu=new L,Hp=new L,$u=new ir,lc=class extends Pt{constructor(t=null,e=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:t,thresholdAngle:e},t!==null){let r=Math.pow(10,4),s=Math.cos(Zs*e),o=t.getIndex(),a=t.getAttribute("position"),l=o?o.count:a.count,c=[0,0,0],h=["a","b","c"],u=new Array(3),f={},d=[];for(let p=0;p<l;p+=3){o?(c[0]=o.getX(p),c[1]=o.getX(p+1),c[2]=o.getX(p+2)):(c[0]=p,c[1]=p+1,c[2]=p+2);let{a:v,b:g,c:m}=$u;if(v.fromBufferAttribute(a,c[0]),g.fromBufferAttribute(a,c[1]),m.fromBufferAttribute(a,c[2]),$u.getNormal(Hp),u[0]=`${Math.round(v.x*r)},${Math.round(v.y*r)},${Math.round(v.z*r)}`,u[1]=`${Math.round(g.x*r)},${Math.round(g.y*r)},${Math.round(g.z*r)}`,u[2]=`${Math.round(m.x*r)},${Math.round(m.y*r)},${Math.round(m.z*r)}`,!(u[0]===u[1]||u[1]===u[2]||u[2]===u[0]))for(let w=0;w<3;w++){let M=(w+1)%3,_=u[w],x=u[M],b=$u[h[w]],S=$u[h[M]],y=`${_}_${x}`,T=`${x}_${_}`;T in f&&f[T]?(Hp.dot(f[T].normal)<=s&&(d.push(b.x,b.y,b.z),d.push(S.x,S.y,S.z)),f[T]=null):y in f||(f[y]={index0:c[w],index1:c[M],normal:Hp.clone()})}}for(let p in f)if(f[p]){let{index0:v,index1:g}=f[p];qu.fromBufferAttribute(a,v),Yu.fromBufferAttribute(a,g),d.push(qu.x,qu.y,qu.z),d.push(Yu.x,Yu.y,Yu.z)}this.setAttribute("position",new ct(d,3))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}},Mi=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){Rt("Curve: .getPoint() not implemented.")}getPointAt(t,e){let n=this.getUtoTmapping(t);return this.getPoint(n,e)}getPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return e}getSpacedPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPointAt(n/t));return e}getLength(){let t=this.getLengths();return t[t.length-1]}getLengths(t=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===t+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let e=[],n,r=this.getPoint(0),s=0;e.push(0);for(let o=1;o<=t;o++)n=this.getPoint(o/t),s+=n.distanceTo(r),e.push(s),r=n;return this.cacheArcLengths=e,e}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(t,e=null){let n=this.getLengths(),r=0,s=n.length,o;e?o=e:o=t*n[s-1];let a=0,l=s-1,c;for(;a<=l;)if(r=Math.floor(a+(l-a)/2),c=n[r]-o,c<0)a=r+1;else if(c>0)l=r-1;else{l=r;break}if(r=l,n[r]===o)return r/(s-1);let h=n[r],f=n[r+1]-h,d=(o-h)/f;return(r+d)/(s-1)}getTangent(t,e){let r=t-1e-4,s=t+1e-4;r<0&&(r=0),s>1&&(s=1);let o=this.getPoint(r),a=this.getPoint(s),l=e||(o.isVector2?new et:new L);return l.copy(a).sub(o).normalize(),l}getTangentAt(t,e){let n=this.getUtoTmapping(t);return this.getTangent(n,e)}computeFrenetFrames(t,e=!1){let n=new L,r=[],s=[],o=[],a=new L,l=new Gt;for(let d=0;d<=t;d++){let p=d/t;r[d]=this.getTangentAt(p,new L)}s[0]=new L,o[0]=new L;let c=Number.MAX_VALUE,h=Math.abs(r[0].x),u=Math.abs(r[0].y),f=Math.abs(r[0].z);h<=c&&(c=h,n.set(1,0,0)),u<=c&&(c=u,n.set(0,1,0)),f<=c&&n.set(0,0,1),a.crossVectors(r[0],n).normalize(),s[0].crossVectors(r[0],a),o[0].crossVectors(r[0],s[0]);for(let d=1;d<=t;d++){if(s[d]=s[d-1].clone(),o[d]=o[d-1].clone(),a.crossVectors(r[d-1],r[d]),a.length()>Number.EPSILON){a.normalize();let p=Math.acos(ne(r[d-1].dot(r[d]),-1,1));s[d].applyMatrix4(l.makeRotationAxis(a,p))}o[d].crossVectors(r[d],s[d])}if(e===!0){let d=Math.acos(ne(s[0].dot(s[t]),-1,1));d/=t,r[0].dot(a.crossVectors(s[0],s[t]))>0&&(d=-d);for(let p=1;p<=t;p++)s[p].applyMatrix4(l.makeRotationAxis(r[p],d*p)),o[p].crossVectors(r[p],s[p])}return{tangents:r,normals:s,binormals:o}}clone(){return new this.constructor().copy(this)}copy(t){return this.arcLengthDivisions=t.arcLengthDivisions,this}toJSON(){let t={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return t.arcLengthDivisions=this.arcLengthDivisions,t.type=this.type,t}fromJSON(t){return this.arcLengthDivisions=t.arcLengthDivisions,this}},so=class extends Mi{constructor(t=0,e=0,n=1,r=1,s=0,o=Math.PI*2,a=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=t,this.aY=e,this.xRadius=n,this.yRadius=r,this.aStartAngle=s,this.aEndAngle=o,this.aClockwise=a,this.aRotation=l}getPoint(t,e=new et){let n=e,r=Math.PI*2,s=this.aEndAngle-this.aStartAngle,o=Math.abs(s)<Number.EPSILON;for(;s<0;)s+=r;for(;s>r;)s-=r;s<Number.EPSILON&&(o?s=0:s=r),this.aClockwise===!0&&!o&&(s===r?s=-r:s=s-r);let a=this.aStartAngle+t*s,l=this.aX+this.xRadius*Math.cos(a),c=this.aY+this.yRadius*Math.sin(a);if(this.aRotation!==0){let h=Math.cos(this.aRotation),u=Math.sin(this.aRotation),f=l-this.aX,d=c-this.aY;l=f*h-d*u+this.aX,c=f*u+d*h+this.aY}return n.set(l,c)}copy(t){return super.copy(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}toJSON(){let t=super.toJSON();return t.aX=this.aX,t.aY=this.aY,t.xRadius=this.xRadius,t.yRadius=this.yRadius,t.aStartAngle=this.aStartAngle,t.aEndAngle=this.aEndAngle,t.aClockwise=this.aClockwise,t.aRotation=this.aRotation,t}fromJSON(t){return super.fromJSON(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}},cc=class extends so{constructor(t,e,n,r,s,o){super(t,e,n,n,r,s,o),this.isArcCurve=!0,this.type="ArcCurve"}};function jm(){let i=0,t=0,e=0,n=0;function r(s,o,a,l){i=s,t=a,e=-3*s+3*o-2*a-l,n=2*s-2*o+a+l}return{initCatmullRom:function(s,o,a,l,c){r(o,a,c*(a-s),c*(l-o))},initNonuniformCatmullRom:function(s,o,a,l,c,h,u){let f=(o-s)/c-(a-s)/(c+h)+(a-o)/h,d=(a-o)/h-(l-o)/(h+u)+(l-a)/u;f*=h,d*=h,r(o,a,f,d)},calc:function(s){let o=s*s,a=o*s;return i+t*s+e*o+n*a}}}var px=new L,mx=new L,Gp=new jm,Vp=new jm,Wp=new jm,oo=class extends Mi{constructor(t=[],e=!1,n="centripetal",r=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=t,this.closed=e,this.curveType=n,this.tension=r}getPoint(t,e=new L){let n=e,r=this.points,s=r.length,o=(s-(this.closed?0:1))*t,a=Math.floor(o),l=o-a;this.closed?a+=a>0?0:(Math.floor(Math.abs(a)/s)+1)*s:l===0&&a===s-1&&(a=s-2,l=1);let c,h;this.closed||a>0?c=r[(a-1)%s]:(mx.subVectors(r[0],r[1]).add(r[0]),c=mx);let u=r[a%s],f=r[(a+1)%s];if(this.closed||a+2<s?h=r[(a+2)%s]:(px.subVectors(r[s-1],r[s-2]).add(r[s-1]),h=px),this.curveType==="centripetal"||this.curveType==="chordal"){let d=this.curveType==="chordal"?.5:.25,p=Math.pow(c.distanceToSquared(u),d),v=Math.pow(u.distanceToSquared(f),d),g=Math.pow(f.distanceToSquared(h),d);v<1e-4&&(v=1),p<1e-4&&(p=v),g<1e-4&&(g=v),Gp.initNonuniformCatmullRom(c.x,u.x,f.x,h.x,p,v,g),Vp.initNonuniformCatmullRom(c.y,u.y,f.y,h.y,p,v,g),Wp.initNonuniformCatmullRom(c.z,u.z,f.z,h.z,p,v,g)}else this.curveType==="catmullrom"&&(Gp.initCatmullRom(c.x,u.x,f.x,h.x,this.tension),Vp.initCatmullRom(c.y,u.y,f.y,h.y,this.tension),Wp.initCatmullRom(c.z,u.z,f.z,h.z,this.tension));return n.set(Gp.calc(l),Vp.calc(l),Wp.calc(l)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let r=t.points[e];this.points.push(r.clone())}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let r=this.points[e];t.points.push(r.toArray())}return t.closed=this.closed,t.curveType=this.curveType,t.tension=this.tension,t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let r=t.points[e];this.points.push(new L().fromArray(r))}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}};function gx(i,t,e,n,r){let s=(n-t)*.5,o=(r-e)*.5,a=i*i,l=i*a;return(2*e-2*n+s+o)*l+(-3*e+3*n-2*s-o)*a+s*i+e}function gM(i,t){let e=1-i;return e*e*t}function xM(i,t){return 2*(1-i)*i*t}function vM(i,t){return i*i*t}function zl(i,t,e,n){return gM(i,t)+xM(i,e)+vM(i,n)}function _M(i,t){let e=1-i;return e*e*e*t}function yM(i,t){let e=1-i;return 3*e*e*i*t}function MM(i,t){return 3*(1-i)*i*i*t}function bM(i,t){return i*i*i*t}function kl(i,t,e,n,r){return _M(i,t)+yM(i,e)+MM(i,n)+bM(i,r)}var Sa=class extends Mi{constructor(t=new et,e=new et,n=new et,r=new et){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=t,this.v1=e,this.v2=n,this.v3=r}getPoint(t,e=new et){let n=e,r=this.v0,s=this.v1,o=this.v2,a=this.v3;return n.set(kl(t,r.x,s.x,o.x,a.x),kl(t,r.y,s.y,o.y,a.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},hc=class extends Mi{constructor(t=new L,e=new L,n=new L,r=new L){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=t,this.v1=e,this.v2=n,this.v3=r}getPoint(t,e=new L){let n=e,r=this.v0,s=this.v1,o=this.v2,a=this.v3;return n.set(kl(t,r.x,s.x,o.x,a.x),kl(t,r.y,s.y,o.y,a.y),kl(t,r.z,s.z,o.z,a.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},wa=class extends Mi{constructor(t=new et,e=new et){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=t,this.v2=e}getPoint(t,e=new et){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new et){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},uc=class extends Mi{constructor(t=new L,e=new L){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=t,this.v2=e}getPoint(t,e=new L){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new L){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Ea=class extends Mi{constructor(t=new et,e=new et,n=new et){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new et){let n=e,r=this.v0,s=this.v1,o=this.v2;return n.set(zl(t,r.x,s.x,o.x),zl(t,r.y,s.y,o.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Ta=class extends Mi{constructor(t=new L,e=new L,n=new L){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new L){let n=e,r=this.v0,s=this.v1,o=this.v2;return n.set(zl(t,r.x,s.x,o.x),zl(t,r.y,s.y,o.y),zl(t,r.z,s.z,o.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Aa=class extends Mi{constructor(t=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=t}getPoint(t,e=new et){let n=e,r=this.points,s=(r.length-1)*t,o=Math.floor(s),a=s-o,l=r[o===0?o:o-1],c=r[o],h=r[o>r.length-2?r.length-1:o+1],u=r[o>r.length-3?r.length-1:o+2];return n.set(gx(a,l.x,c.x,h.x,u.x),gx(a,l.y,c.y,h.y,u.y)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let r=t.points[e];this.points.push(r.clone())}return this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let r=this.points[e];t.points.push(r.toArray())}return t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let r=t.points[e];this.points.push(new et().fromArray(r))}return this}},wf=Object.freeze({__proto__:null,ArcCurve:cc,CatmullRomCurve3:oo,CubicBezierCurve:Sa,CubicBezierCurve3:hc,EllipseCurve:so,LineCurve:wa,LineCurve3:uc,QuadraticBezierCurve:Ea,QuadraticBezierCurve3:Ta,SplineCurve:Aa}),fc=class extends Mi{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(t){this.curves.push(t)}closePath(){let t=this.curves[0].getPoint(0),e=this.curves[this.curves.length-1].getPoint(1);if(!t.equals(e)){let n=t.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new wf[n](e,t))}return this}getPoint(t,e){let n=t*this.getLength(),r=this.getCurveLengths(),s=0;for(;s<r.length;){if(r[s]>=n){let o=r[s]-n,a=this.curves[s],l=a.getLength(),c=l===0?0:1-o/l;return a.getPointAt(c,e)}s++}return null}getLength(){let t=this.getCurveLengths();return t[t.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let t=[],e=0;for(let n=0,r=this.curves.length;n<r;n++)e+=this.curves[n].getLength(),t.push(e);return this.cacheLengths=t,t}getSpacedPoints(t=40){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return this.autoClose&&e.push(e[0]),e}getPoints(t=12){let e=[],n;for(let r=0,s=this.curves;r<s.length;r++){let o=s[r],a=o.isEllipseCurve?t*2:o.isLineCurve||o.isLineCurve3?1:o.isSplineCurve?t*o.points.length:t,l=o.getPoints(a);for(let c=0;c<l.length;c++){let h=l[c];n&&n.equals(h)||(e.push(h),n=h)}}return this.autoClose&&e.length>1&&!e[e.length-1].equals(e[0])&&e.push(e[0]),e}copy(t){super.copy(t),this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let r=t.curves[e];this.curves.push(r.clone())}return this.autoClose=t.autoClose,this}toJSON(){let t=super.toJSON();t.autoClose=this.autoClose,t.curves=[];for(let e=0,n=this.curves.length;e<n;e++){let r=this.curves[e];t.curves.push(r.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.autoClose=t.autoClose,this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let r=t.curves[e];this.curves.push(new wf[r.type]().fromJSON(r))}return this}},vs=class extends fc{constructor(t){super(),this.type="Path",this.currentPoint=new et,t&&this.setFromPoints(t)}setFromPoints(t){this.moveTo(t[0].x,t[0].y);for(let e=1,n=t.length;e<n;e++)this.lineTo(t[e].x,t[e].y);return this}moveTo(t,e){return this.currentPoint.set(t,e),this}lineTo(t,e){let n=new wa(this.currentPoint.clone(),new et(t,e));return this.curves.push(n),this.currentPoint.set(t,e),this}quadraticCurveTo(t,e,n,r){let s=new Ea(this.currentPoint.clone(),new et(t,e),new et(n,r));return this.curves.push(s),this.currentPoint.set(n,r),this}bezierCurveTo(t,e,n,r,s,o){let a=new Sa(this.currentPoint.clone(),new et(t,e),new et(n,r),new et(s,o));return this.curves.push(a),this.currentPoint.set(s,o),this}splineThru(t){let e=[this.currentPoint.clone()].concat(t),n=new Aa(e);return this.curves.push(n),this.currentPoint.copy(t[t.length-1]),this}arc(t,e,n,r,s,o){let a=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(t+a,e+l,n,r,s,o),this}absarc(t,e,n,r,s,o){return this.absellipse(t,e,n,n,r,s,o),this}ellipse(t,e,n,r,s,o,a,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(t+c,e+h,n,r,s,o,a,l),this}absellipse(t,e,n,r,s,o,a,l){let c=new so(t,e,n,r,s,o,a,l);if(this.curves.length>0){let u=c.getPoint(0);u.equals(this.currentPoint)||this.lineTo(u.x,u.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(t){return super.copy(t),this.currentPoint.copy(t.currentPoint),this}toJSON(){let t=super.toJSON();return t.currentPoint=this.currentPoint.toArray(),t}fromJSON(t){return super.fromJSON(t),this.currentPoint.fromArray(t.currentPoint),this}},_s=class extends vs{constructor(t){super(t),this.uuid=Ci(),this.type="Shape",this.holes=[]}getPointsHoles(t){let e=[];for(let n=0,r=this.holes.length;n<r;n++)e[n]=this.holes[n].getPoints(t);return e}extractPoints(t){return{shape:this.getPoints(t),holes:this.getPointsHoles(t)}}copy(t){super.copy(t),this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let r=t.holes[e];this.holes.push(r.clone())}return this}toJSON(){let t=super.toJSON();t.uuid=this.uuid,t.holes=[];for(let e=0,n=this.holes.length;e<n;e++){let r=this.holes[e];t.holes.push(r.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.uuid=t.uuid,this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let r=t.holes[e];this.holes.push(new vs().fromJSON(r))}return this}};function SM(i,t,e=2){let n=t&&t.length,r=n?t[0]*e:i.length,s=Vv(i,0,r,e,!0),o=[];if(!s||s.next===s.prev)return o;let a,l,c;if(n&&(s=RM(i,t,s,e)),i.length>80*e){a=i[0],l=i[1];let h=a,u=l;for(let f=e;f<r;f+=e){let d=i[f],p=i[f+1];d<a&&(a=d),p<l&&(l=p),d>h&&(h=d),p>u&&(u=p)}c=Math.max(h-a,u-l),c=c!==0?32767/c:0}return dc(s,o,e,a,l,c,0),o}function Vv(i,t,e,n,r){let s;if(r===zM(i,t,e,n)>0)for(let o=t;o<e;o+=n)s=xx(o/n|0,i[o],i[o+1],s);else for(let o=e-n;o>=t;o-=n)s=xx(o/n|0,i[o],i[o+1],s);return s&&Ra(s,s.next)&&(mc(s),s=s.next),s}function ao(i,t){if(!i)return i;t||(t=i);let e=i,n;do if(n=!1,!e.steiner&&(Ra(e,e.next)||Qe(e.prev,e,e.next)===0)){if(mc(e),e=t=e.prev,e===e.next)break;n=!0}else e=e.next;while(n||e!==t);return t}function dc(i,t,e,n,r,s,o){if(!i)return;!o&&s&&DM(i,n,r,s);let a=i;for(;i.prev!==i.next;){let l=i.prev,c=i.next;if(s?EM(i,n,r,s):wM(i)){t.push(l.i,i.i,c.i),mc(i),i=c.next,a=c.next;continue}if(i=c,i===a){o?o===1?(i=TM(ao(i),t),dc(i,t,e,n,r,s,2)):o===2&&AM(i,t,e,n,r,s):dc(ao(i),t,e,n,r,s,1);break}}}function wM(i){let t=i.prev,e=i,n=i.next;if(Qe(t,e,n)>=0)return!1;let r=t.x,s=e.x,o=n.x,a=t.y,l=e.y,c=n.y,h=Math.min(r,s,o),u=Math.min(a,l,c),f=Math.max(r,s,o),d=Math.max(a,l,c),p=n.next;for(;p!==t;){if(p.x>=h&&p.x<=f&&p.y>=u&&p.y<=d&&Fl(r,a,s,l,o,c,p.x,p.y)&&Qe(p.prev,p,p.next)>=0)return!1;p=p.next}return!0}function EM(i,t,e,n){let r=i.prev,s=i,o=i.next;if(Qe(r,s,o)>=0)return!1;let a=r.x,l=s.x,c=o.x,h=r.y,u=s.y,f=o.y,d=Math.min(a,l,c),p=Math.min(h,u,f),v=Math.max(a,l,c),g=Math.max(h,u,f),m=tm(d,p,t,e,n),w=tm(v,g,t,e,n),M=i.prevZ,_=i.nextZ;for(;M&&M.z>=m&&_&&_.z<=w;){if(M.x>=d&&M.x<=v&&M.y>=p&&M.y<=g&&M!==r&&M!==o&&Fl(a,h,l,u,c,f,M.x,M.y)&&Qe(M.prev,M,M.next)>=0||(M=M.prevZ,_.x>=d&&_.x<=v&&_.y>=p&&_.y<=g&&_!==r&&_!==o&&Fl(a,h,l,u,c,f,_.x,_.y)&&Qe(_.prev,_,_.next)>=0))return!1;_=_.nextZ}for(;M&&M.z>=m;){if(M.x>=d&&M.x<=v&&M.y>=p&&M.y<=g&&M!==r&&M!==o&&Fl(a,h,l,u,c,f,M.x,M.y)&&Qe(M.prev,M,M.next)>=0)return!1;M=M.prevZ}for(;_&&_.z<=w;){if(_.x>=d&&_.x<=v&&_.y>=p&&_.y<=g&&_!==r&&_!==o&&Fl(a,h,l,u,c,f,_.x,_.y)&&Qe(_.prev,_,_.next)>=0)return!1;_=_.nextZ}return!0}function TM(i,t){let e=i;do{let n=e.prev,r=e.next.next;!Ra(n,r)&&Xv(n,e,e.next,r)&&pc(n,r)&&pc(r,n)&&(t.push(n.i,e.i,r.i),mc(e),mc(e.next),e=i=r),e=e.next}while(e!==i);return ao(e)}function AM(i,t,e,n,r,s){let o=i;do{let a=o.next.next;for(;a!==o.prev;){if(o.i!==a.i&&UM(o,a)){let l=qv(o,a);o=ao(o,o.next),l=ao(l,l.next),dc(o,t,e,n,r,s,0),dc(l,t,e,n,r,s,0);return}a=a.next}o=o.next}while(o!==i)}function RM(i,t,e,n){let r=[];for(let s=0,o=t.length;s<o;s++){let a=t[s]*n,l=s<o-1?t[s+1]*n:i.length,c=Vv(i,a,l,n,!1);c===c.next&&(c.steiner=!0),r.push(FM(c))}r.sort(CM);for(let s=0;s<r.length;s++)e=IM(r[s],e);return e}function CM(i,t){let e=i.x-t.x;if(e===0&&(e=i.y-t.y,e===0)){let n=(i.next.y-i.y)/(i.next.x-i.x),r=(t.next.y-t.y)/(t.next.x-t.x);e=n-r}return e}function IM(i,t){let e=LM(i,t);if(!e)return t;let n=qv(e,i);return ao(n,n.next),ao(e,e.next)}function LM(i,t){let e=t,n=i.x,r=i.y,s=-1/0,o;if(Ra(i,e))return e;do{if(Ra(i,e.next))return e.next;if(r<=e.y&&r>=e.next.y&&e.next.y!==e.y){let u=e.x+(r-e.y)*(e.next.x-e.x)/(e.next.y-e.y);if(u<=n&&u>s&&(s=u,o=e.x<e.next.x?e:e.next,u===n))return o}e=e.next}while(e!==t);if(!o)return null;let a=o,l=o.x,c=o.y,h=1/0;e=o;do{if(n>=e.x&&e.x>=l&&n!==e.x&&Wv(r<c?n:s,r,l,c,r<c?s:n,r,e.x,e.y)){let u=Math.abs(r-e.y)/(n-e.x);pc(e,i)&&(u<h||u===h&&(e.x>o.x||e.x===o.x&&PM(o,e)))&&(o=e,h=u)}e=e.next}while(e!==a);return o}function PM(i,t){return Qe(i.prev,i,t.prev)<0&&Qe(t.next,i,i.next)<0}function DM(i,t,e,n){let r=i;do r.z===0&&(r.z=tm(r.x,r.y,t,e,n)),r.prevZ=r.prev,r.nextZ=r.next,r=r.next;while(r!==i);r.prevZ.nextZ=null,r.prevZ=null,NM(r)}function NM(i){let t,e=1;do{let n=i,r;i=null;let s=null;for(t=0;n;){t++;let o=n,a=0;for(let c=0;c<e&&(a++,o=o.nextZ,!!o);c++);let l=e;for(;a>0||l>0&&o;)a!==0&&(l===0||!o||n.z<=o.z)?(r=n,n=n.nextZ,a--):(r=o,o=o.nextZ,l--),s?s.nextZ=r:i=r,r.prevZ=s,s=r;n=o}s.nextZ=null,e*=2}while(t>1);return i}function tm(i,t,e,n,r){return i=(i-e)*r|0,t=(t-n)*r|0,i=(i|i<<8)&16711935,i=(i|i<<4)&252645135,i=(i|i<<2)&858993459,i=(i|i<<1)&1431655765,t=(t|t<<8)&16711935,t=(t|t<<4)&252645135,t=(t|t<<2)&858993459,t=(t|t<<1)&1431655765,i|t<<1}function FM(i){let t=i,e=i;do(t.x<e.x||t.x===e.x&&t.y<e.y)&&(e=t),t=t.next;while(t!==i);return e}function Wv(i,t,e,n,r,s,o,a){return(r-o)*(t-a)>=(i-o)*(s-a)&&(i-o)*(n-a)>=(e-o)*(t-a)&&(e-o)*(s-a)>=(r-o)*(n-a)}function Fl(i,t,e,n,r,s,o,a){return!(i===o&&t===a)&&Wv(i,t,e,n,r,s,o,a)}function UM(i,t){return i.next.i!==t.i&&i.prev.i!==t.i&&!BM(i,t)&&(pc(i,t)&&pc(t,i)&&OM(i,t)&&(Qe(i.prev,i,t.prev)||Qe(i,t.prev,t))||Ra(i,t)&&Qe(i.prev,i,i.next)>0&&Qe(t.prev,t,t.next)>0)}function Qe(i,t,e){return(t.y-i.y)*(e.x-t.x)-(t.x-i.x)*(e.y-t.y)}function Ra(i,t){return i.x===t.x&&i.y===t.y}function Xv(i,t,e,n){let r=Ku(Qe(i,t,e)),s=Ku(Qe(i,t,n)),o=Ku(Qe(e,n,i)),a=Ku(Qe(e,n,t));return!!(r!==s&&o!==a||r===0&&Zu(i,e,t)||s===0&&Zu(i,n,t)||o===0&&Zu(e,i,n)||a===0&&Zu(e,t,n))}function Zu(i,t,e){return t.x<=Math.max(i.x,e.x)&&t.x>=Math.min(i.x,e.x)&&t.y<=Math.max(i.y,e.y)&&t.y>=Math.min(i.y,e.y)}function Ku(i){return i>0?1:i<0?-1:0}function BM(i,t){let e=i;do{if(e.i!==i.i&&e.next.i!==i.i&&e.i!==t.i&&e.next.i!==t.i&&Xv(e,e.next,i,t))return!0;e=e.next}while(e!==i);return!1}function pc(i,t){return Qe(i.prev,i,i.next)<0?Qe(i,t,i.next)>=0&&Qe(i,i.prev,t)>=0:Qe(i,t,i.prev)<0||Qe(i,i.next,t)<0}function OM(i,t){let e=i,n=!1,r=(i.x+t.x)/2,s=(i.y+t.y)/2;do e.y>s!=e.next.y>s&&e.next.y!==e.y&&r<(e.next.x-e.x)*(s-e.y)/(e.next.y-e.y)+e.x&&(n=!n),e=e.next;while(e!==i);return n}function qv(i,t){let e=em(i.i,i.x,i.y),n=em(t.i,t.x,t.y),r=i.next,s=t.prev;return i.next=t,t.prev=i,e.next=r,r.prev=e,n.next=e,e.prev=n,s.next=n,n.prev=s,n}function xx(i,t,e,n){let r=em(i,t,e);return n?(r.next=n.next,r.prev=n,n.next.prev=r,n.next=r):(r.prev=r,r.next=r),r}function mc(i){i.next.prev=i.prev,i.prev.next=i.next,i.prevZ&&(i.prevZ.nextZ=i.nextZ),i.nextZ&&(i.nextZ.prevZ=i.prevZ)}function em(i,t,e){return{i,x:t,y:e,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function zM(i,t,e,n){let r=0;for(let s=t,o=e-n;s<e;s+=n)r+=(i[o]-i[s])*(i[s+1]+i[o+1]),o=s;return r}var nm=class{static triangulate(t,e,n=2){return SM(t,e,n)}},Gi=class i{static area(t){let e=t.length,n=0;for(let r=e-1,s=0;s<e;r=s++)n+=t[r].x*t[s].y-t[s].x*t[r].y;return n*.5}static isClockWise(t){return i.area(t)<0}static triangulateShape(t,e){let n=[],r=[],s=[];vx(t),_x(n,t);let o=t.length;e.forEach(vx);for(let l=0;l<e.length;l++)r.push(o),o+=e[l].length,_x(n,e[l]);let a=nm.triangulate(n,r);for(let l=0;l<a.length;l+=3)s.push(a.slice(l,l+3));return s}};function vx(i){let t=i.length;t>2&&i[t-1].equals(i[0])&&i.pop()}function _x(i,t){for(let e=0;e<t.length;e++)i.push(t[e].x),i.push(t[e].y)}var gc=class i extends Pt{constructor(t=new _s([new et(.5,.5),new et(-.5,.5),new et(-.5,-.5),new et(.5,-.5)]),e={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:t,options:e},t=Array.isArray(t)?t:[t];let n=this,r=[],s=[];for(let a=0,l=t.length;a<l;a++){let c=t[a];o(c)}this.setAttribute("position",new ct(r,3)),this.setAttribute("uv",new ct(s,2)),this.computeVertexNormals();function o(a){let l=[],c=e.curveSegments!==void 0?e.curveSegments:12,h=e.steps!==void 0?e.steps:1,u=e.depth!==void 0?e.depth:1,f=e.bevelEnabled!==void 0?e.bevelEnabled:!0,d=e.bevelThickness!==void 0?e.bevelThickness:.2,p=e.bevelSize!==void 0?e.bevelSize:d-.1,v=e.bevelOffset!==void 0?e.bevelOffset:0,g=e.bevelSegments!==void 0?e.bevelSegments:3,m=e.extrudePath,w=e.UVGenerator!==void 0?e.UVGenerator:kM,M,_=!1,x,b,S,y;if(m){M=m.getSpacedPoints(h),_=!0,f=!1;let ut=m.isCatmullRomCurve3?m.closed:!1;x=m.computeFrenetFrames(h,ut),b=new L,S=new L,y=new L}f||(g=0,d=0,p=0,v=0);let T=a.extractPoints(c),A=T.shape,P=T.holes;if(!Gi.isClockWise(A)){A=A.reverse();for(let ut=0,pt=P.length;ut<pt;ut++){let vt=P[ut];Gi.isClockWise(vt)&&(P[ut]=vt.reverse())}}function U(ut){let vt=10000000000000001e-36,mt=ut[0];for(let Mt=1;Mt<=ut.length;Mt++){let Vt=Mt%ut.length,Wt=ut[Vt],V=Wt.x-mt.x,Y=Wt.y-mt.y,I=V*V+Y*Y,X=Math.max(Math.abs(Wt.x),Math.abs(Wt.y),Math.abs(mt.x),Math.abs(mt.y)),rt=vt*X*X;if(I<=rt){ut.splice(Vt,1),Mt--;continue}mt=Wt}}U(A),P.forEach(U);let D=P.length,O=A;for(let ut=0;ut<D;ut++){let pt=P[ut];A=A.concat(pt)}function q(ut,pt,vt){return pt||Kt("ExtrudeGeometry: vec does not exist"),ut.clone().addScaledVector(pt,vt)}let W=A.length;function tt(ut,pt,vt){let mt,Mt,Vt,Wt=ut.x-pt.x,V=ut.y-pt.y,Y=vt.x-ut.x,I=vt.y-ut.y,X=Wt*Wt+V*V,rt=Wt*I-V*Y;if(Math.abs(rt)>Number.EPSILON){let R=Math.sqrt(X),E=Math.sqrt(Y*Y+I*I),F=pt.x-V/R,z=pt.y+Wt/R,H=vt.x-I/E,nt=vt.y+Y/E,ht=((H-F)*I-(nt-z)*Y)/(Wt*I-V*Y);mt=F+Wt*ht-ut.x,Mt=z+V*ht-ut.y;let $=mt*mt+Mt*Mt;if($<=2)return new et(mt,Mt);Vt=Math.sqrt($/2)}else{let R=!1;Wt>Number.EPSILON?Y>Number.EPSILON&&(R=!0):Wt<-Number.EPSILON?Y<-Number.EPSILON&&(R=!0):Math.sign(V)===Math.sign(I)&&(R=!0),R?(mt=-V,Mt=Wt,Vt=Math.sqrt(X)):(mt=Wt,Mt=V,Vt=Math.sqrt(X/2))}return new et(mt/Vt,Mt/Vt)}let Z=[];for(let ut=0,pt=O.length,vt=pt-1,mt=ut+1;ut<pt;ut++,vt++,mt++)vt===pt&&(vt=0),mt===pt&&(mt=0),Z[ut]=tt(O[ut],O[vt],O[mt]);let at=[],lt,Bt=Z.concat();for(let ut=0,pt=D;ut<pt;ut++){let vt=P[ut];lt=[];for(let mt=0,Mt=vt.length,Vt=Mt-1,Wt=mt+1;mt<Mt;mt++,Vt++,Wt++)Vt===Mt&&(Vt=0),Wt===Mt&&(Wt=0),lt[mt]=tt(vt[mt],vt[Vt],vt[Wt]);at.push(lt),Bt=Bt.concat(lt)}let Ct;if(g===0)Ct=Gi.triangulateShape(O,P);else{let ut=[],pt=[];for(let vt=0;vt<g;vt++){let mt=vt/g,Mt=d*Math.cos(mt*Math.PI/2),Vt=p*Math.sin(mt*Math.PI/2)+v;for(let Wt=0,V=O.length;Wt<V;Wt++){let Y=q(O[Wt],Z[Wt],Vt);wt(Y.x,Y.y,-Mt),mt===0&&ut.push(Y)}for(let Wt=0,V=D;Wt<V;Wt++){let Y=P[Wt];lt=at[Wt];let I=[];for(let X=0,rt=Y.length;X<rt;X++){let R=q(Y[X],lt[X],Vt);wt(R.x,R.y,-Mt),mt===0&&I.push(R)}mt===0&&pt.push(I)}}Ct=Gi.triangulateShape(ut,pt)}let ae=Ct.length,ie=p+v;for(let ut=0;ut<W;ut++){let pt=f?q(A[ut],Bt[ut],ie):A[ut];_?(S.copy(x.normals[0]).multiplyScalar(pt.x),b.copy(x.binormals[0]).multiplyScalar(pt.y),y.copy(M[0]).add(S).add(b),wt(y.x,y.y,y.z)):wt(pt.x,pt.y,0)}for(let ut=1;ut<=h;ut++)for(let pt=0;pt<W;pt++){let vt=f?q(A[pt],Bt[pt],ie):A[pt];_?(S.copy(x.normals[ut]).multiplyScalar(vt.x),b.copy(x.binormals[ut]).multiplyScalar(vt.y),y.copy(M[ut]).add(S).add(b),wt(y.x,y.y,y.z)):wt(vt.x,vt.y,u/h*ut)}for(let ut=g-1;ut>=0;ut--){let pt=ut/g,vt=d*Math.cos(pt*Math.PI/2),mt=p*Math.sin(pt*Math.PI/2)+v;for(let Mt=0,Vt=O.length;Mt<Vt;Mt++){let Wt=q(O[Mt],Z[Mt],mt);wt(Wt.x,Wt.y,u+vt)}for(let Mt=0,Vt=P.length;Mt<Vt;Mt++){let Wt=P[Mt];lt=at[Mt];for(let V=0,Y=Wt.length;V<Y;V++){let I=q(Wt[V],lt[V],mt);_?wt(I.x,I.y+M[h-1].y,M[h-1].x+vt):wt(I.x,I.y,u+vt)}}}ee(),it();function ee(){let ut=r.length/3;if(f){let pt=0,vt=W*pt;for(let mt=0;mt<ae;mt++){let Mt=Ct[mt];te(Mt[2]+vt,Mt[1]+vt,Mt[0]+vt)}pt=h+g*2,vt=W*pt;for(let mt=0;mt<ae;mt++){let Mt=Ct[mt];te(Mt[0]+vt,Mt[1]+vt,Mt[2]+vt)}}else{for(let pt=0;pt<ae;pt++){let vt=Ct[pt];te(vt[2],vt[1],vt[0])}for(let pt=0;pt<ae;pt++){let vt=Ct[pt];te(vt[0]+W*h,vt[1]+W*h,vt[2]+W*h)}}n.addGroup(ut,r.length/3-ut,0)}function it(){let ut=r.length/3,pt=0;ft(O,pt),pt+=O.length;for(let vt=0,mt=P.length;vt<mt;vt++){let Mt=P[vt];ft(Mt,pt),pt+=Mt.length}n.addGroup(ut,r.length/3-ut,1)}function ft(ut,pt){let vt=ut.length;for(;--vt>=0;){let mt=vt,Mt=vt-1;Mt<0&&(Mt=ut.length-1);for(let Vt=0,Wt=h+g*2;Vt<Wt;Vt++){let V=W*Vt,Y=W*(Vt+1),I=pt+mt+V,X=pt+Mt+V,rt=pt+Mt+Y,R=pt+mt+Y;xt(I,X,rt,R)}}}function wt(ut,pt,vt){l.push(ut),l.push(pt),l.push(vt)}function te(ut,pt,vt){zt(ut),zt(pt),zt(vt);let mt=r.length/3,Mt=w.generateTopUV(n,r,mt-3,mt-2,mt-1);he(Mt[0]),he(Mt[1]),he(Mt[2])}function xt(ut,pt,vt,mt){zt(ut),zt(pt),zt(mt),zt(pt),zt(vt),zt(mt);let Mt=r.length/3,Vt=w.generateSideWallUV(n,r,Mt-6,Mt-3,Mt-2,Mt-1);he(Vt[0]),he(Vt[1]),he(Vt[3]),he(Vt[1]),he(Vt[2]),he(Vt[3])}function zt(ut){r.push(l[ut*3+0]),r.push(l[ut*3+1]),r.push(l[ut*3+2])}function he(ut){s.push(ut.x),s.push(ut.y)}}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON(),e=this.parameters.shapes,n=this.parameters.options;return HM(e,n,t)}static fromJSON(t,e){let n=[];for(let s=0,o=t.shapes.length;s<o;s++){let a=e[t.shapes[s]];n.push(a)}let r=t.options.extrudePath;return r!==void 0&&(t.options.extrudePath=new wf[r.type]().fromJSON(r)),new i(n,t.options)}},kM={generateTopUV:function(i,t,e,n,r){let s=t[e*3],o=t[e*3+1],a=t[n*3],l=t[n*3+1],c=t[r*3],h=t[r*3+1];return[new et(s,o),new et(a,l),new et(c,h)]},generateSideWallUV:function(i,t,e,n,r,s){let o=t[e*3],a=t[e*3+1],l=t[e*3+2],c=t[n*3],h=t[n*3+1],u=t[n*3+2],f=t[r*3],d=t[r*3+1],p=t[r*3+2],v=t[s*3],g=t[s*3+1],m=t[s*3+2];return Math.abs(a-h)<Math.abs(o-c)?[new et(o,1-l),new et(c,1-u),new et(f,1-p),new et(v,1-m)]:[new et(a,1-l),new et(h,1-u),new et(d,1-p),new et(g,1-m)]}};function HM(i,t,e){if(e.shapes=[],Array.isArray(i))for(let n=0,r=i.length;n<r;n++){let s=i[n];e.shapes.push(s.uuid)}else e.shapes.push(i.uuid);return e.options=Object.assign({},t),t.extrudePath!==void 0&&(e.options.extrudePath=t.extrudePath.toJSON()),e}var $r=class i extends Yr{constructor(t=1,e=0){let n=(1+Math.sqrt(5))/2,r=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],s=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(r,s,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}},ys=class i extends Pt{constructor(t=[new et(0,-.5),new et(.5,0),new et(0,.5)],e=12,n=0,r=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:t,segments:e,phiStart:n,phiLength:r},e=Math.floor(e),r=ne(r,0,Math.PI*2);let s=[],o=[],a=[],l=[],c=[],h=1/e,u=new L,f=new et,d=new L,p=new L,v=new L,g=0,m=0;for(let w=0;w<=t.length-1;w++)switch(w){case 0:g=t[w+1].x-t[w].x,m=t[w+1].y-t[w].y,d.x=m*1,d.y=-g,d.z=m*0,v.copy(d),d.normalize(),l.push(d.x,d.y,d.z);break;case t.length-1:l.push(v.x,v.y,v.z);break;default:g=t[w+1].x-t[w].x,m=t[w+1].y-t[w].y,d.x=m*1,d.y=-g,d.z=m*0,p.copy(d),d.x+=v.x,d.y+=v.y,d.z+=v.z,d.normalize(),l.push(d.x,d.y,d.z),v.copy(p)}for(let w=0;w<=e;w++){let M=n+w*h*r,_=Math.sin(M),x=Math.cos(M);for(let b=0;b<=t.length-1;b++){u.x=t[b].x*_,u.y=t[b].y,u.z=t[b].x*x,o.push(u.x,u.y,u.z),f.x=w/e,f.y=b/(t.length-1),a.push(f.x,f.y);let S=l[3*b+0]*_,y=l[3*b+1],T=l[3*b+0]*x;c.push(S,y,T)}}for(let w=0;w<e;w++)for(let M=0;M<t.length-1;M++){let _=M+w*t.length,x=_,b=_+t.length,S=_+t.length+1,y=_+1;s.push(x,b,y),s.push(S,y,b)}this.setIndex(s),this.setAttribute("position",new ct(o,3)),this.setAttribute("uv",new ct(a,2)),this.setAttribute("normal",new ct(c,3))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.points,t.segments,t.phiStart,t.phiLength)}},Ca=class i extends Yr{constructor(t=1,e=0){let n=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],r=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(n,r,t,e),this.type="OctahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}},Li=class i extends Pt{constructor(t=1,e=1,n=1,r=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:r};let s=t/2,o=e/2,a=Math.floor(n),l=Math.floor(r),c=a+1,h=l+1,u=t/a,f=e/l,d=[],p=[],v=[],g=[];for(let m=0;m<h;m++){let w=m*f-o;for(let M=0;M<c;M++){let _=M*u-s;p.push(_,-w,0),v.push(0,0,1),g.push(M/a),g.push(1-m/l)}}for(let m=0;m<l;m++)for(let w=0;w<a;w++){let M=w+c*m,_=w+c*(m+1),x=w+1+c*(m+1),b=w+1+c*m;d.push(M,_,b),d.push(_,x,b)}this.setIndex(d),this.setAttribute("position",new ct(p,3)),this.setAttribute("normal",new ct(v,3)),this.setAttribute("uv",new ct(g,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.widthSegments,t.heightSegments)}},xc=class i extends Pt{constructor(t=.5,e=1,n=32,r=1,s=0,o=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:t,outerRadius:e,thetaSegments:n,phiSegments:r,thetaStart:s,thetaLength:o},n=Math.max(3,n),r=Math.max(1,r);let a=[],l=[],c=[],h=[],u=t,f=(e-t)/r,d=new L,p=new et;for(let v=0;v<=r;v++){for(let g=0;g<=n;g++){let m=s+g/n*o;d.x=u*Math.cos(m),d.y=u*Math.sin(m),l.push(d.x,d.y,d.z),c.push(0,0,1),p.x=(d.x/e+1)/2,p.y=(d.y/e+1)/2,h.push(p.x,p.y)}u+=f}for(let v=0;v<r;v++){let g=v*(n+1);for(let m=0;m<n;m++){let w=m+g,M=w,_=w+n+1,x=w+n+2,b=w+1;a.push(M,_,b),a.push(_,x,b)}}this.setIndex(a),this.setAttribute("position",new ct(l,3)),this.setAttribute("normal",new ct(c,3)),this.setAttribute("uv",new ct(h,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.innerRadius,t.outerRadius,t.thetaSegments,t.phiSegments,t.thetaStart,t.thetaLength)}},vc=class i extends Pt{constructor(t=new _s([new et(0,.5),new et(-.5,-.5),new et(.5,-.5)]),e=12){super(),this.type="ShapeGeometry",this.parameters={shapes:t,curveSegments:e};let n=[],r=[],s=[],o=[],a=0,l=0;if(Array.isArray(t)===!1)c(t);else for(let h=0;h<t.length;h++)c(t[h]),this.addGroup(a,l,h),a+=l,l=0;this.setIndex(n),this.setAttribute("position",new ct(r,3)),this.setAttribute("normal",new ct(s,3)),this.setAttribute("uv",new ct(o,2));function c(h){let u=r.length/3,f=h.extractPoints(e),d=f.shape,p=f.holes;Gi.isClockWise(d)===!1&&(d=d.reverse());for(let g=0,m=p.length;g<m;g++){let w=p[g];Gi.isClockWise(w)===!0&&(p[g]=w.reverse())}let v=Gi.triangulateShape(d,p);for(let g=0,m=p.length;g<m;g++){let w=p[g];d=d.concat(w)}for(let g=0,m=d.length;g<m;g++){let w=d[g];r.push(w.x,w.y,0),s.push(0,0,1),o.push(w.x,w.y)}for(let g=0,m=v.length;g<m;g++){let w=v[g],M=w[0]+u,_=w[1]+u,x=w[2]+u;n.push(M,_,x),l+=3}}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON(),e=this.parameters.shapes;return GM(e,t)}static fromJSON(t,e){let n=[];for(let r=0,s=t.shapes.length;r<s;r++){let o=e[t.shapes[r]];n.push(o)}return new i(n,t.curveSegments)}};function GM(i,t){if(t.shapes=[],Array.isArray(i))for(let e=0,n=i.length;e<n;e++){let r=i[e];t.shapes.push(r.uuid)}else t.shapes.push(i.uuid);return t}var Zn=class i extends Pt{constructor(t=1,e=32,n=16,r=0,s=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:n,phiStart:r,phiLength:s,thetaStart:o,thetaLength:a},e=Math.max(3,Math.floor(e)),n=Math.max(2,Math.floor(n));let l=Math.min(o+a,Math.PI),c=0,h=[],u=new L,f=new L,d=[],p=[],v=[],g=[];for(let m=0;m<=n;m++){let w=[],M=m/n,_=o+M*a,x=t*Math.cos(_),b=Math.sqrt(t*t-x*x),S=0;m===0&&o===0?S=.5/e:m===n&&l===Math.PI&&(S=-.5/e);for(let y=0;y<=e;y++){let T=y/e,A=r+T*s;u.x=-b*Math.cos(A),u.y=x,u.z=b*Math.sin(A),p.push(u.x,u.y,u.z),f.copy(u).normalize(),v.push(f.x,f.y,f.z),g.push(T+S,1-M),w.push(c++)}h.push(w)}for(let m=0;m<n;m++)for(let w=0;w<e;w++){let M=h[m][w+1],_=h[m][w],x=h[m+1][w],b=h[m+1][w+1];(m!==0||o>0)&&d.push(M,_,b),(m!==n-1||l<Math.PI)&&d.push(_,x,b)}this.setIndex(d),this.setAttribute("position",new ct(p,3)),this.setAttribute("normal",new ct(v,3)),this.setAttribute("uv",new ct(g,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}},_c=class i extends Yr{constructor(t=1,e=0){let n=[1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],r=[2,1,0,0,3,2,1,3,0,2,3,1];super(n,r,t,e),this.type="TetrahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}},lo=class i extends Pt{constructor(t=1,e=.4,n=12,r=48,s=Math.PI*2,o=0,a=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:n,tubularSegments:r,arc:s,thetaStart:o,thetaLength:a},n=Math.floor(n),r=Math.floor(r);let l=[],c=[],h=[],u=[],f=new L,d=new L,p=new L;for(let v=0;v<=n;v++){let g=o+v/n*a;for(let m=0;m<=r;m++){let w=m/r*s;d.x=(t+e*Math.cos(g))*Math.cos(w),d.y=(t+e*Math.cos(g))*Math.sin(w),d.z=e*Math.sin(g),c.push(d.x,d.y,d.z),f.x=t*Math.cos(w),f.y=t*Math.sin(w),p.subVectors(d,f).normalize(),h.push(p.x,p.y,p.z),u.push(m/r),u.push(v/n)}}for(let v=1;v<=n;v++)for(let g=1;g<=r;g++){let m=(r+1)*v+g-1,w=(r+1)*(v-1)+g-1,M=(r+1)*(v-1)+g,_=(r+1)*v+g;l.push(m,w,_),l.push(w,M,_)}this.setIndex(l),this.setAttribute("position",new ct(c,3)),this.setAttribute("normal",new ct(h,3)),this.setAttribute("uv",new ct(u,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}},yc=class i extends Pt{constructor(t=1,e=.4,n=64,r=8,s=2,o=3){super(),this.type="TorusKnotGeometry",this.parameters={radius:t,tube:e,tubularSegments:n,radialSegments:r,p:s,q:o},n=Math.floor(n),r=Math.floor(r);let a=[],l=[],c=[],h=[],u=new L,f=new L,d=new L,p=new L,v=new L,g=new L,m=new L;for(let M=0;M<=n;++M){let _=M/n*s*Math.PI*2;w(_,s,o,t,d),w(_+.01,s,o,t,p),g.subVectors(p,d),m.addVectors(p,d),v.crossVectors(g,m),m.crossVectors(v,g),v.normalize(),m.normalize();for(let x=0;x<=r;++x){let b=x/r*Math.PI*2,S=-e*Math.cos(b),y=e*Math.sin(b);u.x=d.x+(S*m.x+y*v.x),u.y=d.y+(S*m.y+y*v.y),u.z=d.z+(S*m.z+y*v.z),l.push(u.x,u.y,u.z),f.subVectors(u,d).normalize(),c.push(f.x,f.y,f.z),h.push(M/n),h.push(x/r)}}for(let M=1;M<=n;M++)for(let _=1;_<=r;_++){let x=(r+1)*(M-1)+(_-1),b=(r+1)*M+(_-1),S=(r+1)*M+_,y=(r+1)*(M-1)+_;a.push(x,b,y),a.push(b,S,y)}this.setIndex(a),this.setAttribute("position",new ct(l,3)),this.setAttribute("normal",new ct(c,3)),this.setAttribute("uv",new ct(h,2));function w(M,_,x,b,S){let y=Math.cos(M),T=Math.sin(M),A=x/_*M,P=Math.cos(A);S.x=b*(2+P)*.5*y,S.y=b*(2+P)*T*.5,S.z=b*Math.sin(A)*.5}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.tube,t.tubularSegments,t.radialSegments,t.p,t.q)}},Mc=class i extends Pt{constructor(t=new Ta(new L(-1,-1,0),new L(-1,1,0),new L(1,1,0)),e=64,n=1,r=8,s=!1){super(),this.type="TubeGeometry",this.parameters={path:t,tubularSegments:e,radius:n,radialSegments:r,closed:s};let o=t.computeFrenetFrames(e,s);this.tangents=o.tangents,this.normals=o.normals,this.binormals=o.binormals;let a=new L,l=new L,c=new et,h=new L,u=[],f=[],d=[],p=[];v(),this.setIndex(p),this.setAttribute("position",new ct(u,3)),this.setAttribute("normal",new ct(f,3)),this.setAttribute("uv",new ct(d,2));function v(){for(let M=0;M<e;M++)g(M);g(s===!1?e:0),w(),m()}function g(M){h=t.getPointAt(M/e,h);let _=o.normals[M],x=o.binormals[M];for(let b=0;b<=r;b++){let S=b/r*Math.PI*2,y=Math.sin(S),T=-Math.cos(S);l.x=T*_.x+y*x.x,l.y=T*_.y+y*x.y,l.z=T*_.z+y*x.z,l.normalize(),f.push(l.x,l.y,l.z),a.x=h.x+n*l.x,a.y=h.y+n*l.y,a.z=h.z+n*l.z,u.push(a.x,a.y,a.z)}}function m(){for(let M=1;M<=e;M++)for(let _=1;_<=r;_++){let x=(r+1)*(M-1)+(_-1),b=(r+1)*M+(_-1),S=(r+1)*M+_,y=(r+1)*(M-1)+_;p.push(x,b,y),p.push(b,S,y)}}function w(){for(let M=0;M<=e;M++)for(let _=0;_<=r;_++)c.x=M/e,c.y=_/r,d.push(c.x,c.y)}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON();return t.path=this.parameters.path.toJSON(),t}static fromJSON(t){return new i(new wf[t.path.type]().fromJSON(t.path),t.tubularSegments,t.radius,t.radialSegments,t.closed)}},bc=class extends Pt{constructor(t=null){if(super(),this.type="WireframeGeometry",this.parameters={geometry:t},t!==null){let e=[],n=new Set,r=new L,s=new L;if(t.index!==null){let o=t.attributes.position,a=t.index,l=t.groups;l.length===0&&(l=[{start:0,count:a.count,materialIndex:0}]);for(let c=0,h=l.length;c<h;++c){let u=l[c],f=u.start,d=u.count;for(let p=f,v=f+d;p<v;p+=3)for(let g=0;g<3;g++){let m=a.getX(p+g),w=a.getX(p+(g+1)%3);r.fromBufferAttribute(o,m),s.fromBufferAttribute(o,w),yx(r,s,n)===!0&&(e.push(r.x,r.y,r.z),e.push(s.x,s.y,s.z))}}}else{let o=t.attributes.position;for(let a=0,l=o.count/3;a<l;a++)for(let c=0;c<3;c++){let h=3*a+c,u=3*a+(c+1)%3;r.fromBufferAttribute(o,h),s.fromBufferAttribute(o,u),yx(r,s,n)===!0&&(e.push(r.x,r.y,r.z),e.push(s.x,s.y,s.z))}}this.setAttribute("position",new ct(e,3))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}};function yx(i,t,e){let n=`${i.x},${i.y},${i.z}-${t.x},${t.y},${t.z}`,r=`${t.x},${t.y},${t.z}-${i.x},${i.y},${i.z}`;return e.has(n)===!0||e.has(r)===!0?!1:(e.add(n),e.add(r),!0)}var Mx=Object.freeze({__proto__:null,BoxGeometry:Xe,CapsuleGeometry:ro,CircleGeometry:qr,ConeGeometry:hi,CylinderGeometry:$e,DodecahedronGeometry:ac,EdgesGeometry:lc,ExtrudeGeometry:gc,IcosahedronGeometry:$r,LatheGeometry:ys,OctahedronGeometry:Ca,PlaneGeometry:Li,PolyhedronGeometry:Yr,RingGeometry:xc,ShapeGeometry:vc,SphereGeometry:Zn,TetrahedronGeometry:_c,TorusGeometry:lo,TorusKnotGeometry:yc,TubeGeometry:Mc,WireframeGeometry:bc}),Sc=class extends Sn{constructor(t){super(),this.isShadowMaterial=!0,this.type="ShadowMaterial",this.color=new ot(0),this.transparent=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.fog=t.fog,this}};function So(i){let t={};for(let e in i){t[e]={};for(let n in i[e]){let r=i[e][n];if(bx(r))r.isRenderTargetTexture?(Rt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][n]=null):t[e][n]=r.clone();else if(Array.isArray(r))if(bx(r[0])){let s=[];for(let o=0,a=r.length;o<a;o++)s[o]=r[o].clone();t[e][n]=s}else t[e][n]=r.slice();else t[e][n]=r}}return t}function Kn(i){let t={};for(let e=0;e<i.length;e++){let n=So(i[e]);for(let r in n)t[r]=n[r]}return t}function bx(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function VM(i){let t=[];for(let e=0;e<i.length;e++)t.push(i[e].clone());return t}function Qm(i){let t=i.getRenderTarget();return t===null?i.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:me.workingColorSpace}var Rr={clone:So,merge:Kn},WM=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,XM=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Ae=class extends Sn{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=WM,this.fragmentShader=XM,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=So(t.uniforms),this.uniformsGroups=VM(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let r in this.uniforms){let o=this.uniforms[r].value;o&&o.isTexture?e.uniforms[r]={type:"t",value:o.toJSON(t).uuid}:o&&o.isColor?e.uniforms[r]={type:"c",value:o.getHex()}:o&&o.isVector2?e.uniforms[r]={type:"v2",value:o.toArray()}:o&&o.isVector3?e.uniforms[r]={type:"v3",value:o.toArray()}:o&&o.isVector4?e.uniforms[r]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?e.uniforms[r]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?e.uniforms[r]={type:"m4",value:o.toArray()}:e.uniforms[r]={value:o}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let n={};for(let r in this.extensions)this.extensions[r]===!0&&(n[r]=!0);return Object.keys(n).length>0&&(e.extensions=n),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let n in t.uniforms){let r=t.uniforms[n];switch(this.uniforms[n]={},r.type){case"t":this.uniforms[n].value=e[r.value]||null;break;case"c":this.uniforms[n].value=new ot().setHex(r.value);break;case"v2":this.uniforms[n].value=new et().fromArray(r.value);break;case"v3":this.uniforms[n].value=new L().fromArray(r.value);break;case"v4":this.uniforms[n].value=new ye().fromArray(r.value);break;case"m3":this.uniforms[n].value=new re().fromArray(r.value);break;case"m4":this.uniforms[n].value=new Gt().fromArray(r.value);break;default:this.uniforms[n].value=r.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let n in t.extensions)this.extensions[n]=t.extensions[n];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Ms=class extends Ae{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},Ue=class extends Sn{constructor(t){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new ot(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ot(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Ar,this.normalScale=new et(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new bn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={STANDARD:""},this.color.copy(t.color),this.roughness=t.roughness,this.metalness=t.metalness,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.roughnessMap=t.roughnessMap,this.metalnessMap=t.metalnessMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.envMapIntensity=t.envMapIntensity,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},hr=class extends Ue{constructor(t){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new et(1,1),this.clearcoatNormalMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return ne(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(e){this.ior=(1+.4*e)/(1-.4*e)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessRange=[100,400],this.iridescenceThicknessMap=null,this.sheenColor=new ot(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new ot(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new ot(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(t)}get anisotropy(){return this._anisotropy}set anisotropy(t){this._anisotropy>0!=t>0&&this.version++,this._anisotropy=t}get clearcoat(){return this._clearcoat}set clearcoat(t){this._clearcoat>0!=t>0&&this.version++,this._clearcoat=t}get iridescence(){return this._iridescence}set iridescence(t){this._iridescence>0!=t>0&&this.version++,this._iridescence=t}get dispersion(){return this._dispersion}set dispersion(t){this._dispersion>0!=t>0&&this.version++,this._dispersion=t}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(t){this._retroreflectivity>0!=t>0&&this.version++,this._retroreflectivity=t}get sheen(){return this._sheen}set sheen(t){this._sheen>0!=t>0&&this.version++,this._sheen=t}get transmission(){return this._transmission}set transmission(t){this._transmission>0!=t>0&&this.version++,this._transmission=t}copy(t){return super.copy(t),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=t.anisotropy,this.anisotropyRotation=t.anisotropyRotation,this.anisotropyMap=t.anisotropyMap,this.clearcoat=t.clearcoat,this.clearcoatMap=t.clearcoatMap,this.clearcoatRoughness=t.clearcoatRoughness,this.clearcoatRoughnessMap=t.clearcoatRoughnessMap,this.clearcoatNormalMap=t.clearcoatNormalMap,this.clearcoatNormalScale.copy(t.clearcoatNormalScale),this.dispersion=t.dispersion,this.ior=t.ior,this.iridescence=t.iridescence,this.iridescenceMap=t.iridescenceMap,this.iridescenceIOR=t.iridescenceIOR,this.iridescenceThicknessRange=[...t.iridescenceThicknessRange],this.iridescenceThicknessMap=t.iridescenceThicknessMap,this.retroreflectivity=t.retroreflectivity,this.sheen=t.sheen,this.sheenColor.copy(t.sheenColor),this.sheenColorMap=t.sheenColorMap,this.sheenRoughness=t.sheenRoughness,this.sheenRoughnessMap=t.sheenRoughnessMap,this.transmission=t.transmission,this.transmissionMap=t.transmissionMap,this.thickness=t.thickness,this.thicknessMap=t.thicknessMap,this.attenuationDistance=t.attenuationDistance,this.attenuationColor.copy(t.attenuationColor),this.specularIntensity=t.specularIntensity,this.specularIntensityMap=t.specularIntensityMap,this.specularColor.copy(t.specularColor),this.specularColorMap=t.specularColorMap,this}},wc=class extends Sn{constructor(t){super(),this.isMeshPhongMaterial=!0,this.type="MeshPhongMaterial",this.color=new ot(16777215),this.specular=new ot(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ot(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Ar,this.normalScale=new et(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new bn,this.combine=za,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.specular.copy(t.specular),this.shininess=t.shininess,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},Ec=class extends Sn{constructor(t){super(),this.isMeshToonMaterial=!0,this.defines={TOON:""},this.type="MeshToonMaterial",this.color=new ot(16777215),this.map=null,this.gradientMap=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ot(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Ar,this.normalScale=new et(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.alphaMap=null,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.gradientMap=t.gradientMap,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.alphaMap=t.alphaMap,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},Tc=class extends Sn{constructor(t){super(),this.isMeshNormalMaterial=!0,this.type="MeshNormalMaterial",this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Ar,this.normalScale=new et(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.flatShading=!1,this.setValues(t)}copy(t){return super.copy(t),this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.flatShading=t.flatShading,this}},Ac=class extends Sn{constructor(t){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new ot(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ot(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Ar,this.normalScale=new et(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new bn,this.combine=za,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},Ia=class extends Sn{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Hm,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},La=class extends Sn{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}},Rc=class extends Sn{constructor(t){super(),this.isMeshMatcapMaterial=!0,this.defines={MATCAP:""},this.type="MeshMatcapMaterial",this.color=new ot(16777215),this.matcap=null,this.map=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Ar,this.normalScale=new et(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.alphaMap=null,this.wireframe=!1,this.wireframeLinewidth=1,this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={MATCAP:""},this.color.copy(t.color),this.matcap=t.matcap,this.map=t.map,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.alphaMap=t.alphaMap,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.flatShading=t.flatShading,this.fog=t.fog,this}},Cc=class extends Dn{constructor(t){super(),this.isLineDashedMaterial=!0,this.type="LineDashedMaterial",this.scale=1,this.dashSize=3,this.gapSize=1,this.setValues(t)}copy(t){return super.copy(t),this.scale=t.scale,this.dashSize=t.dashSize,this.gapSize=t.gapSize,this}};function nr(i,t){return!i||i.constructor===t?i:typeof t.BYTES_PER_ELEMENT=="number"?new t(i):Array.prototype.slice.call(i)}function Hl(i){return i!==void 0&&i.inTangents!==void 0&&i.outTangents!==void 0}function Yv(i){function t(r,s){return i[r]-i[s]}let e=i.length,n=new Array(e);for(let r=0;r!==e;++r)n[r]=r;return n.sort(t),n}function im(i,t,e){let n=i.length,r=new i.constructor(n);for(let s=0,o=0;o!==n;++s){let a=e[s]*t;for(let l=0;l!==t;++l)r[o++]=i[a+l]}return r}function $v(i,t,e,n){let r=1,s=i[0];for(;s!==void 0&&s[n]===void 0;)s=i[r++];if(s===void 0)return;let o=s[n];if(o!==void 0)if(Array.isArray(o))do o=s[n],o!==void 0&&(t.push(s.time),e.push(...o)),s=i[r++];while(s!==void 0);else if(o.toArray!==void 0)do o=s[n],o!==void 0&&(t.push(s.time),o.toArray(e,e.length)),s=i[r++];while(s!==void 0);else do o=s[n],o!==void 0&&(t.push(s.time),e.push(o)),s=i[r++];while(s!==void 0)}function qM(i,t,e,n,r=30){let s=i.clone();s.name=t;let o=[];for(let l=0;l<s.tracks.length;++l){let c=s.tracks[l],h=c.getValueSize(),u=[],f=[];for(let d=0;d<c.times.length;++d){let p=c.times[d]*r;if(!(p<e||p>=n)){u.push(c.times[d]);for(let v=0;v<h;++v)f.push(c.values[d*h+v])}}u.length!==0&&(c.times=nr(u,c.times.constructor),c.values=nr(f,c.values.constructor),o.push(c))}s.tracks=o;let a=1/0;for(let l=0;l<s.tracks.length;++l)a>s.tracks[l].times[0]&&(a=s.tracks[l].times[0]);for(let l=0;l<s.tracks.length;++l)s.tracks[l].shift(-1*a);return s.resetDuration(),s}function YM(i,t=0,e=i,n=30){n<=0&&(n=30);let r=e.tracks.length,s=t/n;for(let o=0;o<r;++o){let a=e.tracks[o],l=a.ValueTypeName;if(l==="bool"||l==="string")continue;let c=i.tracks.find(function(m){return m.name===a.name&&m.ValueTypeName===l});if(c===void 0)continue;let h=0,u=a.getValueSize();a.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline&&(h=u/3);let f=0,d=c.getValueSize();c.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline&&(f=d/3);let p=a.times.length-1,v;if(s<=a.times[0]){let m=h,w=u-h;v=a.values.slice(m,w)}else if(s>=a.times[p]){let m=p*u+h,w=m+u-h;v=a.values.slice(m,w)}else{let m=a.createInterpolant(),w=h,M=u-h;m.evaluate(s),v=m.resultBuffer.slice(w,M)}l==="quaternion"&&new _e().fromArray(v).normalize().conjugate().toArray(v);let g=c.times.length;for(let m=0;m<g;++m){let w=m*d+f;if(l==="quaternion")_e.multiplyQuaternionsFlat(c.values,w,v,0,c.values,w);else{let M=d-f*2;for(let _=0;_<M;++_)c.values[w+_]-=v[_]}}}return i.blendMode=Td,i}var Ef=class{static convertArray(t,e){return nr(t,e)}static isTypedArray(t){return Fv(t)}static hasTangents(t){return Hl(t)}static getKeyframeOrder(t){return Yv(t)}static sortedArray(t,e,n){return im(t,e,n)}static flattenJSON(t,e,n,r){$v(t,e,n,r)}static subclip(t,e,n,r,s=30){return qM(t,e,n,r,s)}static makeClipAdditive(t,e=0,n=t,r=30){return YM(t,e,n,r)}},Zr=class{constructor(t,e,n,r){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=r!==void 0?r:new e.constructor(n),this.sampleValues=e,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,n=this._cachedIndex,r=e[n],s=e[n-1];t:{e:{let o;n:{i:if(!(t<r)){for(let a=n+2;;){if(r===void 0){if(t<s)break i;return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(s=r,r=e[++n],t<r)break e}o=e.length;break n}if(!(t>=s)){let a=e[1];t<a&&(n=2,s=a);for(let l=n-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(r=s,s=e[--n-1],t>=s)break e}o=n,n=0;break n}break t}for(;n<o;){let a=n+o>>>1;t<e[a]?o=a:n=a+1}if(r=e[n],s=e[n-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,s,r)}return this.interpolate_(n,s,t,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,n=this.sampleValues,r=this.valueSize,s=t*r;for(let o=0;o!==r;++o)e[o]=n[s+o];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Ic=class extends Zr{constructor(t,e,n,r){super(t,e,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:fs,endingEnd:fs}}intervalChanged_(t,e,n){let r=this.parameterPositions,s=t-2,o=t+1,a=r[s],l=r[o];if(a===void 0)switch(this.getSettings_().endingStart){case ds:s=t,a=2*e-n;break;case ha:s=r.length-2,a=e+r[s]-r[s+1];break;default:s=t,a=n}if(l===void 0)switch(this.getSettings_().endingEnd){case ds:o=t,l=2*n-e;break;case ha:o=1,l=n+r[1]-r[0];break;default:o=t-1,l=e}let c=(n-e)*.5,h=this.valueSize;this._weightPrev=c/(e-a),this._weightNext=c/(l-n),this._offsetPrev=s*h,this._offsetNext=o*h}interpolate_(t,e,n,r){let s=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=t*a,c=l-a,h=this._offsetPrev,u=this._offsetNext,f=this._weightPrev,d=this._weightNext,p=(n-e)/(r-e),v=p*p,g=v*p,m=-f*g+2*f*v-f*p,w=(1+f)*g+(-1.5-2*f)*v+(-.5+f)*p+1,M=(-1-d)*g+(1.5+d)*v+.5*p,_=d*g-d*v;for(let x=0;x!==a;++x)s[x]=m*o[h+x]+w*o[c+x]+M*o[l+x]+_*o[u+x];return s}},Pa=class extends Zr{constructor(t,e,n,r){super(t,e,n,r)}interpolate_(t,e,n,r){let s=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=t*a,c=l-a,h=(n-e)/(r-e),u=1-h;for(let f=0;f!==a;++f)s[f]=o[c+f]*u+o[l+f]*h;return s}},Lc=class extends Zr{constructor(t,e,n,r){super(t,e,n,r)}interpolate_(t){return this.copySampleValue_(t-1)}},Pc=class extends Zr{interpolate_(t,e,n,r){let s=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=t*a,c=l-a,h=this.inTangents,u=this.outTangents;if(!h||!u){let p=(n-e)/(r-e),v=1-p;for(let g=0;g!==a;++g)s[g]=o[c+g]*v+o[l+g]*p;return s}let f=a*2,d=t-1;for(let p=0;p!==a;++p){let v=o[c+p],g=o[l+p],m=d*f+p*2,w=u[m],M=u[m+1],_=t*f+p*2,x=h[_],b=h[_+1],S=ZM(n,e,w,x,r);s[p]=Zv(S,v,M,b,g)}return s}};function Zv(i,t,e,n,r){let s=1-i;return s*s*s*t+3*s*s*i*e+3*s*i*i*n+i*i*i*r}function $M(i,t,e,n,r){let s=1-i;return 3*s*s*(e-t)+6*s*i*(n-e)+3*i*i*(r-n)}function ZM(i,t,e,n,r){let s=(i-t)/(r-t);for(let o=0;o<8;o++){let a=Zv(s,t,e,n,r)-i;if(Math.abs(a)<1e-10)break;let l=$M(s,t,e,n,r);if(Math.abs(l)<1e-10)break;s=Math.max(0,Math.min(1,s-a/l))}return s}var ui=class{constructor(t,e,n,r){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=nr(e,this.TimeBufferType),this.values=nr(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,n;if(e.toJSON!==this.toJSON)n=e.toJSON(t);else{n={name:t.name,times:nr(t.times,Array),values:nr(t.values,Array)};let r=t.getInterpolation();r!==t.DefaultInterpolation&&(n.interpolation=r),Hl(t.settings)&&(n.settings={inTangents:nr(t.settings.inTangents,Array),outTangents:nr(t.settings.outTangents,Array)})}return n.type=t.ValueTypeName,n}InterpolantFactoryMethodDiscrete(t){return new Lc(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new Pa(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Ic(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new Pc(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case ca:e=this.InterpolantFactoryMethodDiscrete;break;case Zl:e=this.InterpolantFactoryMethodLinear;break;case Ul:e=this.InterpolantFactoryMethodSmooth;break;case lf:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return Rt("KeyframeTrack:",n),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ca;case this.InterpolantFactoryMethodLinear:return Zl;case this.InterpolantFactoryMethodSmooth:return Ul;case this.InterpolantFactoryMethodBezier:return lf}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let n=0,r=e.length;n!==r;++n)e[n]+=t}return this}scale(t){if(t!==1){let e=this.times;for(let n=0,r=e.length;n!==r;++n)e[n]*=t;Hl(this.settings)&&(Sx(this.settings.inTangents,t),Sx(this.settings.outTangents,t))}return this}trim(t,e){let n=this.times,r=n.length,s=0,o=r-1;for(;s!==r&&n[s]<t;)++s;for(;o!==-1&&n[o]>e;)--o;if(++o,s!==0||o!==r){s>=o&&(o=Math.max(o,1),s=o-1);let a=this.getValueSize();this.times=n.slice(s,o),this.values=this.values.slice(s*a,o*a)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(Kt("KeyframeTrack: Invalid value size in track.",this),t=!1);let n=this.times,r=this.values,s=n.length;s===0&&(Kt("KeyframeTrack: Track is empty.",this),t=!1);let o=null;for(let a=0;a!==s;a++){let l=n[a];if(typeof l=="number"&&isNaN(l)){Kt("KeyframeTrack: Time is not a valid number.",this,a,l),t=!1;break}if(o!==null&&o>l){Kt("KeyframeTrack: Out of order keys.",this,a,l,o),t=!1;break}o=l}if(r!==void 0&&Fv(r))for(let a=0,l=r.length;a!==l;++a){let c=r[a];if(isNaN(c)){Kt("KeyframeTrack: Value is not a valid number.",this,a,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===Ul,s=t.length-1,o=1;for(let a=1;a<s;++a){let l=!1,c=t[a],h=t[a+1];if(c!==h&&(a!==1||c!==t[0]))if(r)l=!0;else{let u=a*n,f=u-n,d=u+n;for(let p=0;p!==n;++p){let v=e[u+p];if(v!==e[f+p]||v!==e[d+p]){l=!0;break}}}if(l){if(a!==o){t[o]=t[a];let u=a*n,f=o*n;for(let d=0;d!==n;++d)e[f+d]=e[u+d]}++o}}if(s>0){t[o]=t[s];for(let a=s*n,l=o*n,c=0;c!==n;++c)e[l+c]=e[a+c];++o}return o!==t.length?(this.times=t.slice(0,o),this.values=e.slice(0,o*n)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),n=this.constructor,r=new n(this.name,t,e);return r.createInterpolant=this.createInterpolant,Hl(this.settings)&&(r.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),r}};function Sx(i,t){for(let e=0,n=i.length;e!==n;e+=2)i[e]*=t}ui.prototype.ValueTypeName="";ui.prototype.TimeBufferType=Float32Array;ui.prototype.ValueBufferType=Float32Array;ui.prototype.DefaultInterpolation=Zl;var wr=class extends ui{constructor(t,e,n){super(t,e,n)}};wr.prototype.ValueTypeName="bool";wr.prototype.ValueBufferType=Array;wr.prototype.DefaultInterpolation=ca;wr.prototype.InterpolantFactoryMethodLinear=void 0;wr.prototype.InterpolantFactoryMethodSmooth=void 0;var Da=class extends ui{constructor(t,e,n,r){super(t,e,n,r)}};Da.prototype.ValueTypeName="color";var co=class extends ui{constructor(t,e,n,r){super(t,e,n,r)}};co.prototype.ValueTypeName="number";var Dc=class extends Zr{constructor(t,e,n,r){super(t,e,n,r)}interpolate_(t,e,n,r){let s=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=(n-e)/(r-e),c=t*a;for(let h=c+a;c!==h;c+=4)_e.slerpFlat(s,0,o,c-a,o,c,l);return s}},ho=class extends ui{constructor(t,e,n,r){super(t,e,n,r)}InterpolantFactoryMethodLinear(t){return new Dc(this.times,this.values,this.getValueSize(),t)}};ho.prototype.ValueTypeName="quaternion";ho.prototype.InterpolantFactoryMethodSmooth=void 0;var Er=class extends ui{constructor(t,e,n){super(t,e,n)}};Er.prototype.ValueTypeName="string";Er.prototype.ValueBufferType=Array;Er.prototype.DefaultInterpolation=ca;Er.prototype.InterpolantFactoryMethodLinear=void 0;Er.prototype.InterpolantFactoryMethodSmooth=void 0;var Na=class extends ui{constructor(t,e,n,r){super(t,e,n,r)}};Na.prototype.ValueTypeName="vector";var bs=class{constructor(t="",e=-1,n=[],r=Lh){this.name=t,this.tracks=n,this.duration=e,this.blendMode=r,this.uuid=Ci(),this.userData={},this.duration<0&&this.resetDuration()}static parse(t){let e=[],n=t.tracks,r=1/(t.fps||1);for(let o=0,a=n.length;o!==a;++o)e.push(JM(n[o]).scale(r));let s=new this(t.name,t.duration,e,t.blendMode);return s.uuid=t.uuid,s.userData=JSON.parse(t.userData||"{}"),s}static toJSON(t){let e=[],n=t.tracks,r={name:t.name,duration:t.duration,tracks:e,uuid:t.uuid,blendMode:t.blendMode,userData:JSON.stringify(t.userData)};for(let s=0,o=n.length;s!==o;++s)e.push(ui.toJSON(n[s]));return r}static CreateFromMorphTargetSequence(t,e,n,r){let s=e.length,o=[];for(let a=0;a<s;a++){let l=[],c=[];l.push((a+s-1)%s,a,(a+1)%s),c.push(0,1,0);let h=Yv(l);l=im(l,1,h),c=im(c,1,h),!r&&l[0]===0&&(l.push(s),c.push(c[0])),o.push(new co(".morphTargetInfluences["+e[a].name+"]",l,c).scale(1/n))}return new this(t,-1,o)}static findByName(t,e){let n=t;if(!Array.isArray(t)){let r=t;n=r.geometry&&r.geometry.animations||r.animations}for(let r=0;r<n.length;r++)if(n[r].name===e)return n[r];return null}static CreateClipsFromMorphTargetSequences(t,e,n){let r={},s=/^([\w-]*?)([\d]+)$/;for(let a=0,l=t.length;a<l;a++){let c=t[a],h=c.name.match(s);if(h&&h.length>1){let u=h[1],f=r[u];f||(r[u]=f=[]),f.push(c)}}let o=[];for(let a in r)o.push(this.CreateFromMorphTargetSequence(a,r[a],e,n));return o}resetDuration(){let t=this.tracks,e=0;for(let n=0,r=t.length;n!==r;++n){let s=this.tracks[n];e=Math.max(e,s.times[s.times.length-1])}return this.duration=e,this}trim(){for(let t=0;t<this.tracks.length;t++)this.tracks[t].trim(0,this.duration);return this}validate(){let t=!0;for(let e=0;e<this.tracks.length;e++)t=t&&this.tracks[e].validate();return t}optimize(){for(let t=0;t<this.tracks.length;t++)this.tracks[t].optimize();return this}clone(){let t=[];for(let n=0;n<this.tracks.length;n++)t.push(this.tracks[n].clone());let e=new this.constructor(this.name,this.duration,t,this.blendMode);return e.userData=JSON.parse(JSON.stringify(this.userData)),e}toJSON(){return this.constructor.toJSON(this)}};function KM(i){switch(i.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return co;case"vector":case"vector2":case"vector3":case"vector4":return Na;case"color":return Da;case"quaternion":return ho;case"bool":case"boolean":return wr;case"string":return Er}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+i)}function JM(i){if(i.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let t=KM(i.type);if(i.times===void 0){let n=[],r=[];$v(i.keys,n,r,"value"),i.times=n,i.values=r}let e;return t.parse!==void 0?e=t.parse(i):e=new t(i.name,i.times,i.values,i.interpolation),Hl(i.settings)&&(e.settings={inTangents:nr(i.settings.inTangents,Float32Array),outTangents:nr(i.settings.outTangents,Float32Array)}),e}var rr={enabled:!1,files:{},add:function(i,t){this.enabled!==!1&&(wx(i)||(this.files[i]=t))},get:function(i){if(this.enabled!==!1&&!wx(i))return this.files[i]},remove:function(i){delete this.files[i]},clear:function(){this.files={}}};function wx(i){try{let t=i.slice(i.indexOf(":")+1);return new URL(t).protocol==="blob:"}catch{return!1}}var Fa=class{constructor(t,e,n){let r=this,s=!1,o=0,a=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=n,this._abortController=null,this.itemStart=function(h){a++,s===!1&&r.onStart!==void 0&&r.onStart(h,o,a),s=!0},this.itemEnd=function(h){o++,r.onProgress!==void 0&&r.onProgress(h,o,a),o===a&&(s=!1,r.onLoad!==void 0&&r.onLoad())},this.itemError=function(h){r.onError!==void 0&&r.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,f=c.length;u<f;u+=2){let d=c[u],p=c[u+1];if(d.global&&(d.lastIndex=0),d.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},t0=new Fa,Bn=class{constructor(t){this.manager=t!==void 0?t:t0,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let n=this;return new Promise(function(r,s){n.load(t,r,e,s)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}abort(){return this}};Bn.DEFAULT_MATERIAL_NAME="__DEFAULT";var zr={},rm=class extends Error{constructor(t,e){super(t),this.response=e}},Vi=class extends Bn{constructor(t){super(t),this.mimeType="",this.responseType="",this._abortController=new AbortController}load(t,e,n,r){t===void 0&&(t=""),this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let s=rr.get(`file:${t}`);if(s!==void 0){this.manager.itemStart(t),setTimeout(()=>{e&&e(s),this.manager.itemEnd(t)},0);return}if(zr[t]!==void 0){zr[t].push({onLoad:e,onProgress:n,onError:r});return}zr[t]=[],zr[t].push({onLoad:e,onProgress:n,onError:r});let o=new Request(t,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin",signal:typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal}),a=this.mimeType,l=this.responseType;fetch(o).then(c=>{if(c.status===200||c.status===0){if(c.status===0&&Rt("FileLoader: HTTP Status 0 received."),typeof ReadableStream>"u"||c.body===void 0||c.body.getReader===void 0)return c;let h=zr[t],u=c.body.getReader(),f=c.headers.get("X-File-Size")||c.headers.get("Content-Length"),d=f?parseInt(f):0,p=d!==0,v=0,g=new ReadableStream({start(m){w();function w(){u.read().then(({done:M,value:_})=>{if(M)m.close();else{v+=_.byteLength;let x=new ProgressEvent("progress",{lengthComputable:p,loaded:v,total:d});for(let b=0,S=h.length;b<S;b++){let y=h[b];y.onProgress&&y.onProgress(x)}m.enqueue(_),w()}},M=>{m.error(M)})}}});return new Response(g)}else throw new rm(`fetch for "${c.url}" responded with ${c.status}: ${c.statusText}`,c)}).then(c=>{switch(l){case"arraybuffer":return c.arrayBuffer();case"blob":return c.blob();case"document":return c.text().then(h=>new DOMParser().parseFromString(h,a));case"json":return c.json();default:if(a==="")return c.text();{let u=/charset="?([^;"\s]*)"?/i.exec(a),f=u&&u[1]?u[1].toLowerCase():void 0,d=new TextDecoder(f);return c.arrayBuffer().then(p=>d.decode(p))}}}).then(c=>{rr.add(`file:${t}`,c);let h=zr[t];delete zr[t];for(let u=0,f=h.length;u<f;u++){let d=h[u];d.onLoad&&d.onLoad(c)}}).catch(c=>{let h=zr[t];if(h===void 0)throw this.manager.itemError(t),c;delete zr[t];for(let u=0,f=h.length;u<f;u++){let d=h[u];d.onError&&d.onError(c)}this.manager.itemError(t)}).finally(()=>{this.manager.itemEnd(t)}),this.manager.itemStart(t)}setResponseType(t){return this.responseType=t,this}setMimeType(t){return this.mimeType=t,this}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}},Tf=class extends Bn{constructor(t){super(t)}load(t,e,n,r){let s=this,o=new Vi(this.manager);o.setPath(this.path),o.setRequestHeader(this.requestHeader),o.setWithCredentials(this.withCredentials),o.load(t,function(a){try{e(s.parse(JSON.parse(a)))}catch(l){r?r(l):Kt(l),s.manager.itemError(t)}},n,r)}parse(t){let e=[];for(let n=0;n<t.length;n++){let r=bs.parse(t[n]);e.push(r)}return e}},Af=class extends Bn{constructor(t){super(t)}load(t,e,n,r){let s=this,o=[],a=new io,l=new Vi(this.manager);l.setPath(this.path),l.setResponseType("arraybuffer"),l.setRequestHeader(this.requestHeader),l.setWithCredentials(s.withCredentials);let c=0;function h(u){l.load(t[u],function(f){let d=s.parse(f,!0);o[u]={width:d.width,height:d.height,format:d.format,mipmaps:d.mipmaps},c+=1,c===6&&(d.mipmapCount===1&&(a.minFilter=be),a.image=o,a.format=d.format,a.needsUpdate=!0,e&&e(a))},n,r)}if(Array.isArray(t))for(let u=0,f=t.length;u<f;++u)h(u);else l.load(t,function(u){let f=s.parse(u,!0);if(f.isCubemap){let d=f.mipmaps.length/f.mipmapCount;for(let p=0;p<d;p++){o[p]={mipmaps:[]};for(let v=0;v<f.mipmapCount;v++)o[p].mipmaps.push(f.mipmaps[p*f.mipmapCount+v]),o[p].format=f.format,o[p].width=f.width,o[p].height=f.height}a.image=o}else a.image.width=f.width,a.image.height=f.height,a.mipmaps=f.mipmaps;f.mipmapCount===1&&(a.minFilter=be),a.format=f.format,a.needsUpdate=!0,e&&e(a)},n,r);return a}},ea=new WeakMap,Ss=class extends Bn{constructor(t){super(t)}load(t,e,n,r){this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let s=this,o=rr.get(`image:${t}`);if(o!==void 0){if(o.complete===!0)s.manager.itemStart(t),setTimeout(function(){e&&e(o),s.manager.itemEnd(t)},0);else{let u=ea.get(o);u===void 0&&(u=[],ea.set(o,u)),u.push({onLoad:e,onError:r})}return o}let a=fa("img");function l(){h(),e&&e(this);let u=ea.get(this)||[];for(let f=0;f<u.length;f++){let d=u[f];d.onLoad&&d.onLoad(this)}ea.delete(this),s.manager.itemEnd(t)}function c(u){h(),r&&r(u),rr.remove(`image:${t}`);let f=ea.get(this)||[];for(let d=0;d<f.length;d++){let p=f[d];p.onError&&p.onError(u)}ea.delete(this),s.manager.itemError(t),s.manager.itemEnd(t)}function h(){a.removeEventListener("load",l,!1),a.removeEventListener("error",c,!1)}return a.addEventListener("load",l,!1),a.addEventListener("error",c,!1),t.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(a.crossOrigin=this.crossOrigin),rr.add(`image:${t}`,a),s.manager.itemStart(t),a.src=t,a}},Rf=class extends Bn{constructor(t){super(t)}load(t,e,n,r){let s=new xs;s.colorSpace=Pe;let o=new Ss(this.manager);o.setCrossOrigin(this.crossOrigin),o.setPath(this.path);let a=0;function l(c){o.load(t[c],function(h){s.images[c]=h,a++,a===6&&(s.needsUpdate=!0,e&&e(s))},void 0,r)}for(let c=0;c<t.length;++c)l(c);return s}},Cf=class extends Bn{constructor(t){super(t)}load(t,e,n,r){let s=this,o=new Un,a=new Vi(this.manager);return a.setResponseType("arraybuffer"),a.setRequestHeader(this.requestHeader),a.setPath(this.path),a.setWithCredentials(s.withCredentials),a.load(t,function(l){let c;try{c=s.parse(l)}catch(h){r!==void 0?r(h):Kt(h);return}s._applyTexData(o,c),e&&e(o,c)},n,r),o}createDataTexture(t){let e=new Un;return this._applyTexData(e,this.parse(t)),e}_applyTexData(t,e){e.image!==void 0?t.image=e.image:e.data!==void 0&&(t.image.width=e.width,t.image.height=e.height,t.image.data=e.data),t.wrapS=e.wrapS!==void 0?e.wrapS:li,t.wrapT=e.wrapT!==void 0?e.wrapT:li,t.magFilter=e.magFilter!==void 0?e.magFilter:be,t.minFilter=e.minFilter!==void 0?e.minFilter:be,t.anisotropy=e.anisotropy!==void 0?e.anisotropy:1,e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.mipmaps!==void 0&&(t.mipmaps=e.mipmaps,t.minFilter=Nn),e.mipmapCount===1&&(t.minFilter=be),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),t.needsUpdate=!0}},If=class extends Bn{constructor(t){super(t)}load(t,e,n,r){let s=new an,o=new Ss(this.manager);return o.setCrossOrigin(this.crossOrigin),o.setPath(this.path),o.load(t,function(a){s.image=a,s.needsUpdate=!0,e!==void 0&&e(s)},n,r),s}},ur=class extends Se{constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new ot(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},uo=class extends ur{constructor(t,e,n){super(t,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Se.DEFAULT_UP),this.updateMatrix(),this.groundColor=new ot(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},Xp=new Gt,Ex=new L,Tx=new L,fo=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new et(512,512),this.mapType=An,this.map=null,this.mapPass=null,this.matrix=new Gt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Sr,this._frameExtents=new et(1,1),this._viewportCount=1,this._viewports=[new ye(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;Ex.setFromMatrixPosition(t.matrixWorld),e.position.copy(Ex),Tx.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(Tx),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,n,r){Xp.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),n.setFromProjectionMatrix(Xp,t.coordinateSystem,t.reversedDepth);let s=this._frameExtents,o=r?r.z/s.x:1,a=r?r.w/s.y:1,l=r?r.x/s.x:0,c=r?r.y/s.y:0;t.coordinateSystem===ps||t.reversedDepth?e.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,1,0,0,0,0,1):e.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,.5,.5,0,0,0,1),e.multiply(Xp)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.biasNode=t.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},Ju=new L,ju=new _e,Mr=new L,po=class extends Se{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Gt,this.projectionMatrix=new Gt,this.projectionMatrixInverse=new Gt,this.coordinateSystem=_i,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(Ju,ju,Mr),Mr.x===1&&Mr.y===1&&Mr.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Ju,ju,Mr.set(1,1,1)).invert()}updateWorldMatrix(t,e,n=!1){super.updateWorldMatrix(t,e,n),this.matrixWorld.decompose(Ju,ju,Mr),Mr.x===1&&Mr.y===1&&Mr.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Ju,ju,Mr.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},hs=new L,Ax=new et,Rx=new et,on=class extends po{constructor(t=50,e=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=Js*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(Zs*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Js*2*Math.atan(Math.tan(Zs*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,n){hs.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(hs.x,hs.y).multiplyScalar(-t/hs.z),hs.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(hs.x,hs.y).multiplyScalar(-t/hs.z)}getViewSize(t,e){return this.getViewBounds(t,Ax,Rx),e.subVectors(Rx,Ax)}setViewOffset(t,e,n,r,s,o){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=r,this.view.width=s,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(Zs*.5*this.fov)/this.zoom,n=2*e,r=this.aspect*n,s=-.5*r,o=this.view;if(this.view!==null&&this.view.enabled){let l=o.fullWidth,c=o.fullHeight;s+=o.offsetX*r/l,e-=o.offsetY*n/c,r*=o.width/l,n*=o.height/c}let a=this.filmOffset;a!==0&&(s+=t*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+r,e,e-n,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}},sm=class extends fo{constructor(){super(new on(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(t){let e=this.camera,n=Js*2*t.angle*this.focus,r=this.mapSize.width/this.mapSize.height*this.aspect,s=t.distance||e.far;(n!==e.fov||r!==e.aspect||s!==e.far)&&(e.fov=n,e.aspect=r,e.far=s,e.updateProjectionMatrix()),super.updateMatrices(t)}copy(t){return super.copy(t),this.focus=t.focus,this.aspect=t.aspect,this}toJSON(){let t=super.toJSON();return t.focus=this.focus,t.aspect=this.aspect,t}},Nc=class extends ur{constructor(t,e,n=0,r=Math.PI/3,s=0,o=2){super(t,e),this.isSpotLight=!0,this.type="SpotLight",this.position.copy(Se.DEFAULT_UP),this.updateMatrix(),this.target=new Se,this.distance=n,this.angle=r,this.penumbra=s,this.decay=o,this.map=null,this.shadow=new sm}get power(){return this.intensity*Math.PI}set power(t){this.intensity=t/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.distance=t.distance,this.angle=t.angle,this.penumbra=t.penumbra,this.decay=t.decay,this.target=t.target.clone(),this.map=t.map,this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.distance=this.distance,e.object.angle=this.angle,e.object.decay=this.decay,e.object.penumbra=this.penumbra,e.object.target=this.target.uuid,this.map&&this.map.isTexture&&(e.object.map=this.map.toJSON(t).uuid),e.object.shadow=this.shadow.toJSON(),e}},om=class extends fo{constructor(){super(new on(90,1,.5,500)),this.isPointLightShadow=!0}},Fc=class extends ur{constructor(t,e,n=0,r=2){super(t,e),this.isPointLight=!0,this.type="PointLight",this.distance=n,this.decay=r,this.shadow=new om}get power(){return this.intensity*4*Math.PI}set power(t){this.intensity=t/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.distance=t.distance,this.decay=t.decay,this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.distance=this.distance,e.object.decay=this.decay,e.object.shadow=this.shadow.toJSON(),e}},Wi=class extends po{constructor(t=-1,e=1,n=1,r=-1,s=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=r,this.near=s,this.far=o,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,r,s,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=r,this.view.width=s,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,s=n-t,o=n+t,a=r+e,l=r-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=c*this.view.offsetX,o=s+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(s,o,a,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},am=class extends fo{constructor(){super(new Wi(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},mo=class extends ur{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Se.DEFAULT_UP),this.updateMatrix(),this.target=new Se,this.shadow=new am}dispose(){super.dispose(),this.shadow.dispose()}copy(t){return super.copy(t),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}},Uc=class extends ur{constructor(t,e){super(t,e),this.isAmbientLight=!0,this.type="AmbientLight"}},Bc=class extends ur{constructor(t,e,n=10,r=10){super(t,e),this.isRectAreaLight=!0,this.type="RectAreaLight",this.width=n,this.height=r}get power(){return this.intensity*this.width*this.height*Math.PI}set power(t){this.intensity=t/(this.width*this.height*Math.PI)}copy(t){return super.copy(t),this.width=t.width,this.height=t.height,this}toJSON(t){let e=super.toJSON(t);return e.object.width=this.width,e.object.height=this.height,e}},Ua=class{constructor(){this.isSphericalHarmonics3=!0,this.coefficients=[];for(let t=0;t<9;t++)this.coefficients.push(new L)}set(t){for(let e=0;e<9;e++)this.coefficients[e].copy(t[e]);return this}zero(){for(let t=0;t<9;t++)this.coefficients[t].set(0,0,0);return this}getAt(t,e){let n=t.x,r=t.y,s=t.z,o=this.coefficients;return e.copy(o[0]).multiplyScalar(.282095),e.addScaledVector(o[1],.488603*r),e.addScaledVector(o[2],.488603*s),e.addScaledVector(o[3],.488603*n),e.addScaledVector(o[4],1.092548*(n*r)),e.addScaledVector(o[5],1.092548*(r*s)),e.addScaledVector(o[6],.315392*(3*s*s-1)),e.addScaledVector(o[7],1.092548*(n*s)),e.addScaledVector(o[8],.546274*(n*n-r*r)),e}getIrradianceAt(t,e){let n=t.x,r=t.y,s=t.z,o=this.coefficients;return e.copy(o[0]).multiplyScalar(.886227),e.addScaledVector(o[1],2*.511664*r),e.addScaledVector(o[2],2*.511664*s),e.addScaledVector(o[3],2*.511664*n),e.addScaledVector(o[4],2*.429043*n*r),e.addScaledVector(o[5],2*.429043*r*s),e.addScaledVector(o[6],.743125*s*s-.247708),e.addScaledVector(o[7],2*.429043*n*s),e.addScaledVector(o[8],.429043*(n*n-r*r)),e}add(t){for(let e=0;e<9;e++)this.coefficients[e].add(t.coefficients[e]);return this}addScaledSH(t,e){for(let n=0;n<9;n++)this.coefficients[n].addScaledVector(t.coefficients[n],e);return this}scale(t){for(let e=0;e<9;e++)this.coefficients[e].multiplyScalar(t);return this}lerp(t,e){for(let n=0;n<9;n++)this.coefficients[n].lerp(t.coefficients[n],e);return this}equals(t){for(let e=0;e<9;e++)if(!this.coefficients[e].equals(t.coefficients[e]))return!1;return!0}copy(t){return this.set(t.coefficients)}clone(){return new this.constructor().copy(this)}fromArray(t,e=0){let n=this.coefficients;for(let r=0;r<9;r++)n[r].fromArray(t,e+r*3);return this}toArray(t=[],e=0){let n=this.coefficients;for(let r=0;r<9;r++)n[r].toArray(t,e+r*3);return t}static getBasisAt(t,e){let n=t.x,r=t.y,s=t.z;e[0]=.282095,e[1]=.488603*r,e[2]=.488603*s,e[3]=.488603*n,e[4]=1.092548*n*r,e[5]=1.092548*r*s,e[6]=.315392*(3*s*s-1),e[7]=1.092548*n*s,e[8]=.546274*(n*n-r*r)}},Oc=class extends ur{constructor(t=new Ua,e=1){super(void 0,e),this.isLightProbe=!0,this.sh=t}copy(t){return super.copy(t),this.sh.copy(t.sh),this}toJSON(t){let e=super.toJSON(t);return e.object.sh=this.sh.toArray(),e}},Cx={},zc=class i extends Bn{constructor(t){super(t),this.textures={}}load(t,e,n,r){let s=this,o=new Vi(s.manager);o.setPath(s.path),o.setRequestHeader(s.requestHeader),o.setWithCredentials(s.withCredentials),o.load(t,function(a){try{e(s.parse(JSON.parse(a)))}catch(l){r?r(l):Kt(l),s.manager.itemError(t)}},n,r)}parse(t){let e=this.createMaterialFromType(t.type);return e.fromJSON(t,this.textures),e}setTextures(t){return this.textures=t,this}createMaterialFromType(t){return i.createMaterialFromType(t)}static createMaterialFromType(t){let n={ShadowMaterial:Sc,SpriteMaterial:_a,RawShaderMaterial:Ms,ShaderMaterial:Ae,PointsMaterial:Ma,MeshPhysicalMaterial:hr,MeshStandardMaterial:Ue,MeshPhongMaterial:wc,MeshToonMaterial:Ec,MeshNormalMaterial:Tc,MeshLambertMaterial:Ac,MeshDepthMaterial:Ia,MeshDistanceMaterial:La,MeshBasicMaterial:Pn,MeshMatcapMaterial:Rc,LineDashedMaterial:Cc,LineBasicMaterial:Dn,Material:Sn,...Cx}[t],r;return n===void 0?(br(`MaterialLoader: Unknown material type "${t}". Use .registerMaterial() before starting the deserialization process.`),r=new Sn):r=new n,r}static registerMaterial(t,e){Cx[t]=e}},Ba=class{static extractUrlBase(t){let e=t.lastIndexOf("/");return e===-1?"./":t.slice(0,e+1)}static resolveURL(t,e){return typeof t!="string"||t===""?"":(/^https?:\/\//i.test(e)&&/^\//.test(t)&&(e=e.replace(/(^https?:\/\/[^\/]+).*/i,"$1")),/^(https?:)?\/\//i.test(t)||/^data:.*,.*$/i.test(t)||/^blob:.*$/i.test(t)?t:e+t)}},kc=class extends Pt{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}},Hc=class extends Bn{constructor(t){super(t)}load(t,e,n,r){let s=this,o=new Vi(s.manager);o.setPath(s.path),o.setRequestHeader(s.requestHeader),o.setWithCredentials(s.withCredentials),o.load(t,function(a){try{e(s.parse(JSON.parse(a)))}catch(l){r?r(l):Kt(l),s.manager.itemError(t)}},n,r)}parse(t){let e={},n={};function r(d,p){if(e[p]!==void 0)return e[p];let g=d.interleavedBuffers[p],m=s(d,g.buffer),w=oa(g.type,m),M=new gs(w,g.stride);return M.uuid=g.uuid,g.usage!==void 0&&M.setUsage(g.usage),e[p]=M,M}function s(d,p){if(n[p]!==void 0)return n[p];let g=d.arrayBuffers[p],m=new Uint32Array(g).buffer;return n[p]=m,m}let o=t.isInstancedBufferGeometry?new kc:new Pt,a=t.data.index;if(a!==void 0){let d=oa(a.type,a.array);o.setIndex(new le(d,1))}let l=t.data.attributes;for(let d in l){let p=l[d],v;if(p.isInterleavedBufferAttribute){let g=r(t.data,p.data);v=new Wr(g,p.itemSize,p.offset,p.normalized)}else{let g=oa(p.type,p.array),m=p.isInstancedBufferAttribute?ci:le;v=new m(g,p.itemSize,p.normalized)}p.name!==void 0&&(v.name=p.name),p.usage!==void 0&&v.setUsage(p.usage),p.gpuType!==void 0&&(v.gpuType=p.gpuType),o.setAttribute(d,v)}let c=t.data.morphAttributes;if(c)for(let d in c){let p=c[d],v=[];for(let g=0,m=p.length;g<m;g++){let w=p[g],M;if(w.isInterleavedBufferAttribute){let _=r(t.data,w.data);M=new Wr(_,w.itemSize,w.offset,w.normalized)}else{let _=oa(w.type,w.array);M=new le(_,w.itemSize,w.normalized)}w.name!==void 0&&(M.name=w.name),w.usage!==void 0&&M.setUsage(w.usage),w.gpuType!==void 0&&(M.gpuType=w.gpuType),v.push(M)}o.morphAttributes[d]=v}t.data.morphTargetsRelative&&(o.morphTargetsRelative=!0);let u=t.data.groups||t.data.drawcalls||t.data.offsets;if(u!==void 0)for(let d=0,p=u.length;d!==p;++d){let v=u[d];o.addGroup(v.start,v.count,v.materialIndex)}let f=t.data.boundingSphere;return f!==void 0&&(o.boundingSphere=new vn().fromJSON(f)),t.name&&(o.name=t.name),t.userData&&(o.userData=t.userData),o}},qp={},Lf=class extends Bn{constructor(t){super(t)}load(t,e,n,r){let s=this,o=this.path===""?Ba.extractUrlBase(t):this.path;this.resourcePath=this.resourcePath||o;let a=new Vi(this.manager);a.setPath(this.path),a.setRequestHeader(this.requestHeader),a.setWithCredentials(this.withCredentials),a.load(t,function(l){let c=null;try{c=JSON.parse(l)}catch(u){r!==void 0&&r(u),Kt("ObjectLoader: Can't parse "+t+".",u.message);return}let h=c.metadata;if(h===void 0||h.type===void 0||h.type.toLowerCase()==="geometry"){r!==void 0&&r(new Error("THREE.ObjectLoader: Can't load "+t)),Kt("ObjectLoader: Can't load "+t);return}s.parse(c,e)},n,r)}async loadAsync(t,e){let n=this,r=this.path===""?Ba.extractUrlBase(t):this.path;this.resourcePath=this.resourcePath||r;let s=new Vi(this.manager);s.setPath(this.path),s.setRequestHeader(this.requestHeader),s.setWithCredentials(this.withCredentials);let o=await s.loadAsync(t,e),a;try{a=JSON.parse(o)}catch(c){throw new Error("THREE.ObjectLoader: Can't parse "+t+". "+c.message)}let l=a.metadata;if(l===void 0||l.type===void 0||l.type.toLowerCase()==="geometry")throw new Error("THREE.ObjectLoader: Can't load "+t);return await n.parseAsync(a)}parse(t,e){let n=this.parseAnimations(t.animations),r=this.parseShapes(t.shapes),s=this.parseGeometries(t.geometries,r),o=this.parseImages(t.images,function(){e!==void 0&&e(c)}),a=this.parseTextures(t.textures,o),l=this.parseMaterials(t.materials,a),c=this.parseObject(t.object,s,l,a,n),h=this.parseSkeletons(t.skeletons,c);if(this.bindSkeletons(c,h),this.bindLightTargets(c),e!==void 0){let u=!1;for(let f in o)if(o[f].data instanceof HTMLImageElement){u=!0;break}u===!1&&e(c)}return c}async parseAsync(t){let e=this.parseAnimations(t.animations),n=this.parseShapes(t.shapes),r=this.parseGeometries(t.geometries,n),s=await this.parseImagesAsync(t.images),o=this.parseTextures(t.textures,s),a=this.parseMaterials(t.materials,o),l=this.parseObject(t.object,r,a,o,e),c=this.parseSkeletons(t.skeletons,l);return this.bindSkeletons(l,c),this.bindLightTargets(l),l}static registerGeometry(t,e){qp[t]=e}parseShapes(t){let e={};if(t!==void 0)for(let n=0,r=t.length;n<r;n++){let s=new _s().fromJSON(t[n]);e[s.uuid]=s}return e}parseSkeletons(t,e){let n={},r={};if(e.traverse(function(s){s.isBone&&(r[s.uuid]=s)}),t!==void 0)for(let s=0,o=t.length;s<o;s++){let a=new ec().fromJSON(t[s],r);n[a.uuid]=a}return n}parseGeometries(t,e){let n={};if(t!==void 0){let r=new Hc;for(let s=0,o=t.length;s<o;s++){let a,l=t[s];switch(l.type){case"BufferGeometry":case"InstancedBufferGeometry":a=r.parse(l);break;default:l.type in Mx?a=Mx[l.type].fromJSON(l,e):l.type in qp?a=qp[l.type].fromJSON(l,e):Rt(`ObjectLoader: Unknown geometry type "${l.type}". Use .registerGeometry() before starting the deserialization process.`)}a.uuid=l.uuid,l.name!==void 0&&(a.name=l.name),l.userData!==void 0&&(a.userData=l.userData),n[l.uuid]=a}}return n}parseMaterials(t,e){let n={},r={};if(t!==void 0){let s=new zc;s.setTextures(e);for(let o=0,a=t.length;o<a;o++){let l=t[o];n[l.uuid]===void 0&&(n[l.uuid]=s.parse(l)),r[l.uuid]=n[l.uuid]}}return r}parseAnimations(t){let e={};if(t!==void 0)for(let n=0;n<t.length;n++){let r=t[n],s=bs.parse(r);e[s.uuid]=s}return e}parseImages(t,e){let n=this,r={},s;function o(l){return l=n.manager.resolveURL(l),n.manager.itemStart(l),s.load(l,function(){n.manager.itemEnd(l)},void 0,function(){n.manager.itemError(l),n.manager.itemEnd(l)})}function a(l){if(typeof l=="string"){let c=l,h=/^(\/\/)|([a-z]+:(\/\/)?)/i.test(c)?c:n.resourcePath+c;return o(h)}else return l.data?{data:oa(l.type,l.data),width:l.width,height:l.height}:null}if(t!==void 0&&t.length>0){let l=new Fa(e);s=new Ss(l),s.setCrossOrigin(this.crossOrigin);for(let c=0,h=t.length;c<h;c++){let u=t[c],f=u.url;if(Array.isArray(f)){let d=[];for(let p=0,v=f.length;p<v;p++){let g=f[p],m=a(g);m!==null&&(m instanceof HTMLImageElement?d.push(m):d.push(new Un(m.data,m.width,m.height)))}r[u.uuid]=new Hi(d)}else{let d=a(u.url);r[u.uuid]=new Hi(d)}}}return r}async parseImagesAsync(t){let e=this,n={},r;async function s(o){if(typeof o=="string"){let a=o,l=/^(\/\/)|([a-z]+:(\/\/)?)/i.test(a)?a:e.resourcePath+a;return await r.loadAsync(l)}else return o.data?{data:oa(o.type,o.data),width:o.width,height:o.height}:null}if(t!==void 0&&t.length>0){r=new Ss(this.manager),r.setCrossOrigin(this.crossOrigin);for(let o=0,a=t.length;o<a;o++){let l=t[o],c=l.url;if(Array.isArray(c)){let h=[];for(let u=0,f=c.length;u<f;u++){let d=c[u],p=await s(d);p!==null&&(p instanceof HTMLImageElement?h.push(p):h.push(new Un(p.data,p.width,p.height)))}n[l.uuid]=new Hi(h)}else{let h=await s(l.url);n[l.uuid]=new Hi(h)}}}return n}parseTextures(t,e){function n(s,o){return typeof s=="number"?s:(Rt("ObjectLoader.parseTexture: Constant should be in numeric form.",s),o[s])}let r={};if(t!==void 0)for(let s=0,o=t.length;s<o;s++){let a=t[s];a.image===void 0&&Rt('ObjectLoader: No "image" specified for',a.uuid),e[a.image]===void 0&&Rt("ObjectLoader: Undefined image",a.image);let l=e[a.image],c=l.data,h;Array.isArray(c)?(h=new xs,c.length===6&&(h.needsUpdate=!0)):(c&&c.data?h=new Un:h=new an,c&&(h.needsUpdate=!0)),h.source=l,h.uuid=a.uuid,a.name!==void 0&&(h.name=a.name),a.mapping!==void 0&&(h.mapping=n(a.mapping,jM)),a.channel!==void 0&&(h.channel=a.channel),a.offset!==void 0&&h.offset.fromArray(a.offset),a.repeat!==void 0&&h.repeat.fromArray(a.repeat),a.center!==void 0&&h.center.fromArray(a.center),a.rotation!==void 0&&(h.rotation=a.rotation),a.wrap!==void 0&&(h.wrapS=n(a.wrap[0],Ix),h.wrapT=n(a.wrap[1],Ix)),a.format!==void 0&&(h.format=a.format),a.internalFormat!==void 0&&(h.internalFormat=a.internalFormat),a.type!==void 0&&(h.type=a.type),a.colorSpace!==void 0&&(h.colorSpace=a.colorSpace),a.minFilter!==void 0&&(h.minFilter=n(a.minFilter,Lx)),a.magFilter!==void 0&&(h.magFilter=n(a.magFilter,Lx)),a.anisotropy!==void 0&&(h.anisotropy=a.anisotropy),a.flipY!==void 0&&(h.flipY=a.flipY),a.generateMipmaps!==void 0&&(h.generateMipmaps=a.generateMipmaps),a.premultiplyAlpha!==void 0&&(h.premultiplyAlpha=a.premultiplyAlpha),a.unpackAlignment!==void 0&&(h.unpackAlignment=a.unpackAlignment),a.compareFunction!==void 0&&(h.compareFunction=a.compareFunction),a.normalized!==void 0&&(h.normalized=a.normalized),a.userData!==void 0&&(h.userData=a.userData),r[a.uuid]=h}return r}parseObject(t,e,n,r,s){let o;function a(f){return e[f]===void 0&&Rt("ObjectLoader: Undefined geometry",f),e[f]}function l(f){if(f!==void 0){if(Array.isArray(f)){let d=[];for(let p=0,v=f.length;p<v;p++){let g=f[p];n[g]===void 0&&Rt("ObjectLoader: Undefined material",g),d.push(n[g])}return d}return n[f]===void 0&&Rt("ObjectLoader: Undefined material",f),n[f]}}function c(f){return r[f]===void 0&&Rt("ObjectLoader: Undefined texture",f),r[f]}let h,u;switch(t.type){case"Scene":o=new or,t.background!==void 0&&(Number.isInteger(t.background)?o.background=new ot(t.background):o.background=c(t.background)),t.environment!==void 0&&(o.environment=c(t.environment)),t.fog!==void 0&&(t.fog.type==="Fog"?o.fog=new eo(t.fog.color,t.fog.near,t.fog.far):t.fog.type==="FogExp2"&&(o.fog=new Jl(t.fog.color,t.fog.density)),t.fog.name!==""&&(o.fog.name=t.fog.name)),t.backgroundBlurriness!==void 0&&(o.backgroundBlurriness=t.backgroundBlurriness),t.backgroundIntensity!==void 0&&(o.backgroundIntensity=t.backgroundIntensity),t.backgroundRotation!==void 0&&o.backgroundRotation.fromArray(t.backgroundRotation),t.environmentIntensity!==void 0&&(o.environmentIntensity=t.environmentIntensity),t.environmentRotation!==void 0&&o.environmentRotation.fromArray(t.environmentRotation);break;case"PerspectiveCamera":o=new on(t.fov,t.aspect,t.near,t.far),t.focus!==void 0&&(o.focus=t.focus),t.zoom!==void 0&&(o.zoom=t.zoom),t.filmGauge!==void 0&&(o.filmGauge=t.filmGauge),t.filmOffset!==void 0&&(o.filmOffset=t.filmOffset),t.view!==void 0&&(o.view=Object.assign({},t.view));break;case"OrthographicCamera":o=new Wi(t.left,t.right,t.top,t.bottom,t.near,t.far),t.zoom!==void 0&&(o.zoom=t.zoom),t.view!==void 0&&(o.view=Object.assign({},t.view));break;case"AmbientLight":o=new Uc(t.color,t.intensity);break;case"DirectionalLight":o=new mo(t.color,t.intensity),o.target=t.target||"";break;case"PointLight":o=new Fc(t.color,t.intensity,t.distance,t.decay);break;case"RectAreaLight":o=new Bc(t.color,t.intensity,t.width,t.height);break;case"SpotLight":o=new Nc(t.color,t.intensity,t.distance,t.angle,t.penumbra,t.decay),o.target=t.target||"";break;case"HemisphereLight":o=new uo(t.color,t.groundColor,t.intensity);break;case"LightProbe":let f=new Ua().fromArray(t.sh);o=new Oc(f,t.intensity);break;case"SkinnedMesh":h=a(t.geometry),u=l(t.material),o=new tc(h,u),t.bindMode!==void 0&&(o.bindMode=t.bindMode),t.bindMatrix!==void 0&&o.bindMatrix.fromArray(t.bindMatrix),t.skeleton!==void 0&&(o.skeleton=t.skeleton);break;case"Mesh":h=a(t.geometry),u=l(t.material),o=new It(h,u);break;case"InstancedMesh":h=a(t.geometry),u=l(t.material);let d=t.count,p=t.instanceMatrix,v=t.instanceColor;o=new ar(h,u,d),o.instanceMatrix=new ci(new Float32Array(p.array),16),v!==void 0&&(o.instanceColor=new ci(new Float32Array(v.array),v.itemSize));break;case"BatchedMesh":h=a(t.geometry),u=l(t.material),o=new ic(t.maxInstanceCount,t.maxVertexCount,t.maxIndexCount,u),o.geometry=h,o.perObjectFrustumCulled=t.perObjectFrustumCulled,o.sortObjects=t.sortObjects,o._drawRanges=t.drawRanges,o._reservedRanges=t.reservedRanges,o._geometryInfo=t.geometryInfo.map(g=>{let m=null,w=null;return g.boundingBox!==void 0&&(m=new fn().fromJSON(g.boundingBox)),g.boundingSphere!==void 0&&(w=new vn().fromJSON(g.boundingSphere)),{...g,boundingBox:m,boundingSphere:w}}),o._instanceInfo=t.instanceInfo,o._availableInstanceIds=t._availableInstanceIds,o._availableGeometryIds=t._availableGeometryIds,o._nextIndexStart=t.nextIndexStart,o._nextVertexStart=t.nextVertexStart,o._geometryCount=t.geometryCount,o._maxInstanceCount=t.maxInstanceCount,o._maxVertexCount=t.maxVertexCount,o._maxIndexCount=t.maxIndexCount,o._geometryInitialized=t.geometryInitialized,o._matricesTexture=c(t.matricesTexture.uuid),o._indirectTexture=c(t.indirectTexture.uuid),t.colorsTexture!==void 0&&(o._colorsTexture=c(t.colorsTexture.uuid)),t.boundingSphere!==void 0&&(o.boundingSphere=new vn().fromJSON(t.boundingSphere)),t.boundingBox!==void 0&&(o.boundingBox=new fn().fromJSON(t.boundingBox));break;case"LOD":o=new Ql;break;case"Line":o=new lr(a(t.geometry),l(t.material));break;case"LineLoop":o=new rc(a(t.geometry),l(t.material));break;case"LineSegments":o=new Ii(a(t.geometry),l(t.material));break;case"PointCloud":case"Points":o=new no(a(t.geometry),l(t.material));break;case"Sprite":o=new jl(l(t.material));break;case"Group":o=new $n;break;case"Bone":o=new ya;break;default:o=new Se}if(o.uuid=t.uuid,t.name!==void 0&&(o.name=t.name),t.matrix!==void 0?(o.matrix.fromArray(t.matrix),t.matrixAutoUpdate!==void 0&&(o.matrixAutoUpdate=t.matrixAutoUpdate),o.matrixAutoUpdate&&o.matrix.decompose(o.position,o.quaternion,o.scale)):(t.position!==void 0&&o.position.fromArray(t.position),t.rotation!==void 0&&o.rotation.fromArray(t.rotation),t.quaternion!==void 0&&o.quaternion.fromArray(t.quaternion),t.scale!==void 0&&o.scale.fromArray(t.scale)),t.up!==void 0&&o.up.fromArray(t.up),t.pivot!==void 0&&(o.pivot=new L().fromArray(t.pivot)),t.morphTargetDictionary!==void 0&&(o.morphTargetDictionary=Object.assign({},t.morphTargetDictionary)),t.morphTargetInfluences!==void 0&&(o.morphTargetInfluences=t.morphTargetInfluences.slice()),t.castShadow!==void 0&&(o.castShadow=t.castShadow),t.receiveShadow!==void 0&&(o.receiveShadow=t.receiveShadow),t.shadow&&(t.shadow.intensity!==void 0&&(o.shadow.intensity=t.shadow.intensity),t.shadow.bias!==void 0&&(o.shadow.bias=t.shadow.bias),t.shadow.normalBias!==void 0&&(o.shadow.normalBias=t.shadow.normalBias),t.shadow.radius!==void 0&&(o.shadow.radius=t.shadow.radius),t.shadow.blurSamples!==void 0&&(o.shadow.blurSamples=t.shadow.blurSamples),t.shadow.focus!==void 0&&(o.shadow.focus=t.shadow.focus),t.shadow.aspect!==void 0&&(o.shadow.aspect=t.shadow.aspect),t.shadow.mapSize!==void 0&&o.shadow.mapSize.fromArray(t.shadow.mapSize),t.shadow.camera!==void 0&&(o.shadow.camera=this.parseObject(t.shadow.camera))),t.visible!==void 0&&(o.visible=t.visible),t.frustumCulled!==void 0&&(o.frustumCulled=t.frustumCulled),t.renderOrder!==void 0&&(o.renderOrder=t.renderOrder),t.static!==void 0&&(o.static=t.static),t.userData!==void 0&&(o.userData=t.userData),t.layers!==void 0&&(o.layers.mask=t.layers),t.children!==void 0){let f=t.children;for(let d=0;d<f.length;d++)o.add(this.parseObject(f[d],e,n,r,s))}if(t.animations!==void 0){let f=t.animations;for(let d=0;d<f.length;d++){let p=f[d];o.animations.push(s[p])}}if(t.type==="LOD"){t.autoUpdate!==void 0&&(o.autoUpdate=t.autoUpdate);let f=t.levels;for(let d=0;d<f.length;d++){let p=f[d],v=o.getObjectByProperty("uuid",p.object);v!==void 0&&o.addLevel(v,p.distance,p.hysteresis)}}return o}bindSkeletons(t,e){Object.keys(e).length!==0&&t.traverse(function(n){if(n.isSkinnedMesh===!0&&n.skeleton!==void 0){let r=e[n.skeleton];r===void 0?Rt("ObjectLoader: No skeleton found with UUID:",n.skeleton):n.bind(r,n.bindMatrix)}})}bindLightTargets(t){t.traverse(function(e){if(e.isDirectionalLight||e.isSpotLight){let n=e.target,r=t.getObjectByProperty("uuid",n);r!==void 0?e.target=r:e.target=new Se}})}},jM={UVMapping:$c,CubeReflectionMapping:fr,CubeRefractionMapping:Jr,EquirectangularReflectionMapping:qa,EquirectangularRefractionMapping:Ya,CubeUVReflectionMapping:_o},Ix={RepeatWrapping:_n,ClampToEdgeWrapping:li,MirroredRepeatWrapping:la},Lx={NearestFilter:Ke,NearestMipmapNearestFilter:_d,NearestMipmapLinearFilter:yo,LinearFilter:be,LinearMipmapNearestFilter:$a,LinearMipmapLinearFilter:Nn},Yp=new WeakMap,Pf=class extends Bn{constructor(t){super(t),this.isImageBitmapLoader=!0,typeof createImageBitmap>"u"&&Rt("ImageBitmapLoader: createImageBitmap() not supported."),typeof fetch>"u"&&Rt("ImageBitmapLoader: fetch() not supported."),this.options={premultiplyAlpha:"none"},this._abortController=new AbortController}setOptions(t){return this.options=t,this}load(t,e,n,r){t===void 0&&(t=""),this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let s=this,o=rr.get(`image-bitmap:${t}`);if(o!==void 0){if(s.manager.itemStart(t),o.then){o.then(c=>{Yp.has(o)===!0?(r&&r(Yp.get(o)),s.manager.itemError(t),s.manager.itemEnd(t)):(e&&e(c),s.manager.itemEnd(t))});return}setTimeout(function(){e&&e(o),s.manager.itemEnd(t)},0);return}let a={};a.credentials=this.crossOrigin==="anonymous"?"same-origin":"include",a.headers=this.requestHeader,a.signal=typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal;let l=fetch(t,a).then(function(c){return c.blob()}).then(function(c){return createImageBitmap(c,Object.assign({},s.options,{colorSpaceConversion:"none"}))}).then(function(c){return rr.add(`image-bitmap:${t}`,c),e&&e(c),s.manager.itemEnd(t),c}).catch(function(c){r&&r(c),Yp.set(l,c),rr.remove(`image-bitmap:${t}`),s.manager.itemError(t),s.manager.itemEnd(t)});rr.add(`image-bitmap:${t}`,l),s.manager.itemStart(t)}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}},Qu,Oa=class{static getContext(){return Qu===void 0&&(Qu=new(window.AudioContext||window.webkitAudioContext)),Qu}static setContext(t){Qu=t}},Df=class extends Bn{constructor(t){super(t)}load(t,e,n,r){let s=this,o=new Vi(this.manager);o.setResponseType("arraybuffer"),o.setPath(this.path),o.setRequestHeader(this.requestHeader),o.setWithCredentials(this.withCredentials),o.load(t,function(l){try{let c=l.slice(0),h=Oa.getContext(),u=t+"#decode";s.manager.itemStart(u),h.decodeAudioData(c,function(f){e(f),s.manager.itemEnd(u)}).catch(function(f){a(f),s.manager.itemEnd(u)})}catch(c){a(c)}},n,r);function a(l){r?r(l):Kt(l),s.manager.itemError(t)}}},Px=new Gt,Dx=new Gt,Vs=new Gt,Nf=class{constructor(){this.type="StereoCamera",this.aspect=1,this.eyeSep=.064,this.cameraL=new on,this.cameraL.layers.enable(1),this.cameraL.matrixAutoUpdate=!1,this.cameraR=new on,this.cameraR.layers.enable(2),this.cameraR.matrixAutoUpdate=!1,this._cache={focus:null,fov:null,aspect:null,near:null,far:null,zoom:null,eyeSep:null}}update(t){let e=this._cache;if(e.focus!==t.focus||e.fov!==t.fov||e.aspect!==t.aspect*this.aspect||e.near!==t.near||e.far!==t.far||e.zoom!==t.zoom||e.eyeSep!==this.eyeSep){e.focus=t.focus,e.fov=t.fov,e.aspect=t.aspect*this.aspect,e.near=t.near,e.far=t.far,e.zoom=t.zoom,e.eyeSep=this.eyeSep,Vs.copy(t.projectionMatrix);let r=e.eyeSep/2,s=r*e.near/e.focus,o=e.near*Math.tan(Zs*e.fov*.5)/e.zoom,a,l;Dx.elements[12]=-r,Px.elements[12]=r,a=-o*e.aspect+s,l=o*e.aspect+s,Vs.elements[0]=2*e.near/(l-a),Vs.elements[8]=(l+a)/(l-a),this.cameraL.projectionMatrix.copy(Vs),a=-o*e.aspect-s,l=o*e.aspect-s,Vs.elements[0]=2*e.near/(l-a),Vs.elements[8]=(l+a)/(l-a),this.cameraR.projectionMatrix.copy(Vs)}this.cameraL.matrix.copy(t.matrixWorld).multiply(Dx),this.cameraL.matrixWorldNeedsUpdate=!0,this.cameraR.matrix.copy(t.matrixWorld).multiply(Px),this.cameraR.matrixWorldNeedsUpdate=!0}},na=-90,ia=1,Gc=class extends Se{constructor(t,e,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new on(na,ia,t,e);r.layers=this.layers,this.add(r);let s=new on(na,ia,t,e);s.layers=this.layers,this.add(s);let o=new on(na,ia,t,e);o.layers=this.layers,this.add(o);let a=new on(na,ia,t,e);a.layers=this.layers,this.add(a);let l=new on(na,ia,t,e);l.layers=this.layers,this.add(l);let c=new on(na,ia,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[n,r,s,o,a,l]=e;for(let c of e)this.remove(c);if(t===_i)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===ps)n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[s,o,a,l,c,h]=this.children,u=t.getRenderTarget(),f=t.getActiveCubeFace(),d=t.getActiveMipmapLevel(),p=t.xr.enabled;t.xr.enabled=!1;let v=n.texture.generateMipmaps;n.texture.generateMipmaps=!1;let g=!1;t.isWebGLRenderer===!0?g=t.state.buffers.depth.getReversed():g=t.reversedDepthBuffer,t.setRenderTarget(n,0,r),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,s),t.setRenderTarget(n,1,r),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(n,2,r),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(n,3,r),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(n,4,r),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),n.texture.generateMipmaps=v,t.setRenderTarget(n,5,r),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(u,f,d),t.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},Vc=class extends on{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t}},go=class{constructor(){this._previousTime=0,this._currentTime=0,this._startTime=performance.now(),this._delta=0,this._elapsed=0,this._timescale=1,this._document=null,this._pageVisibilityHandler=null}connect(t){this._document=t,t.hidden!==void 0&&(this._pageVisibilityHandler=QM.bind(this),t.addEventListener("visibilitychange",this._pageVisibilityHandler,!1))}disconnect(){this._pageVisibilityHandler!==null&&(this._document.removeEventListener("visibilitychange",this._pageVisibilityHandler),this._pageVisibilityHandler=null),this._document=null}getDelta(){return this._delta/1e3}getElapsed(){return this._elapsed/1e3}getTimescale(){return this._timescale}setTimescale(t){return this._timescale=t,this}reset(){return this._currentTime=performance.now()-this._startTime,this}dispose(){this.disconnect()}update(t){return this._pageVisibilityHandler!==null&&this._document.hidden===!0?this._delta=0:(this._previousTime=this._currentTime,this._currentTime=(t!==void 0?t:performance.now())-this._startTime,this._delta=(this._currentTime-this._previousTime)*this._timescale,this._elapsed+=this._delta),this}};function QM(){this._document.hidden===!1&&this.reset()}var Ws=new L,$p=new _e,tb=new L,Xs=new L,qs=new L,Ff=class extends Se{constructor(){super(),this.type="AudioListener",this.context=Oa.getContext(),this.gain=this.context.createGain(),this.gain.connect(this.context.destination),this.filter=null,this.timeDelta=0,this._timer=new go}getInput(){return this.gain}removeFilter(){return this.filter!==null&&(this.gain.disconnect(this.filter),this.filter.disconnect(this.context.destination),this.gain.connect(this.context.destination),this.filter=null),this}getFilter(){return this.filter}setFilter(t){return this.filter!==null?(this.gain.disconnect(this.filter),this.filter.disconnect(this.context.destination)):this.gain.disconnect(this.context.destination),this.filter=t,this.gain.connect(this.filter),this.filter.connect(this.context.destination),this}getMasterVolume(){return this.gain.gain.value}setMasterVolume(t){return this.gain.gain.setTargetAtTime(t,this.context.currentTime,.01),this}updateMatrixWorld(t){super.updateMatrixWorld(t),this._timer.update();let e=this.context.listener;if(this.timeDelta=this._timer.getDelta(),this.matrixWorld.decompose(Ws,$p,tb),Xs.set(0,0,-1).applyQuaternion($p),qs.set(0,1,0).applyQuaternion($p),e.positionX){let n=this.context.currentTime+this.timeDelta;e.positionX.linearRampToValueAtTime(Ws.x,n),e.positionY.linearRampToValueAtTime(Ws.y,n),e.positionZ.linearRampToValueAtTime(Ws.z,n),e.forwardX.linearRampToValueAtTime(Xs.x,n),e.forwardY.linearRampToValueAtTime(Xs.y,n),e.forwardZ.linearRampToValueAtTime(Xs.z,n),e.upX.linearRampToValueAtTime(qs.x,n),e.upY.linearRampToValueAtTime(qs.y,n),e.upZ.linearRampToValueAtTime(qs.z,n)}else e.setPosition(Ws.x,Ws.y,Ws.z),e.setOrientation(Xs.x,Xs.y,Xs.z,qs.x,qs.y,qs.z)}},Wc=class extends Se{constructor(t){super(),this.type="Audio",this.listener=t,this.context=t.context,this.gain=this.context.createGain(),this.gain.connect(t.getInput()),this.autoplay=!1,this.buffer=null,this.detune=0,this.loop=!1,this.loopStart=0,this.loopEnd=0,this.offset=0,this.duration=void 0,this.playbackRate=1,this.isPlaying=!1,this.hasPlaybackControl=!0,this.source=null,this.sourceType="empty",this._startedAt=0,this._progress=0,this._connected=!1,this.filters=[]}getOutput(){return this.gain}setNodeSource(t){return this.hasPlaybackControl=!1,this.sourceType="audioNode",this.source=t,this.connect(),this}setMediaElementSource(t){return this.hasPlaybackControl=!1,this.sourceType="mediaNode",this.source=this.context.createMediaElementSource(t),this.connect(),this}setMediaStreamSource(t){return this.hasPlaybackControl=!1,this.sourceType="mediaStreamNode",this.source=this.context.createMediaStreamSource(t),this.connect(),this}setBuffer(t){return this.buffer=t,this.sourceType="buffer",this.autoplay&&this.play(),this}play(t=0){if(this.isPlaying===!0){Rt("Audio: Audio is already playing.");return}if(this.hasPlaybackControl===!1){Rt("Audio: this Audio has no playback control.");return}this._startedAt=this.context.currentTime+t;let e=this.context.createBufferSource();return e.buffer=this.buffer,e.loop=this.loop,e.loopStart=this.loopStart,e.loopEnd=this.loopEnd,e.onended=this.onEnded.bind(this),e.start(this._startedAt,this._progress+this.offset,this.duration),this.isPlaying=!0,this.source=e,this.setDetune(this.detune),this.setPlaybackRate(this.playbackRate),this.connect()}pause(){if(this.hasPlaybackControl===!1){Rt("Audio: this Audio has no playback control.");return}return this.isPlaying===!0&&(this._progress+=Math.max(this.context.currentTime-this._startedAt,0)*this.playbackRate,this.loop===!0&&(this._progress=this._progress%(this.duration||this.buffer.duration)),this.source.stop(),this.source.onended=null,this.isPlaying=!1),this}stop(t=0){if(this.hasPlaybackControl===!1){Rt("Audio: this Audio has no playback control.");return}return this._progress=0,this.source!==null&&(this.source.stop(this.context.currentTime+t),this.source.onended=null),this.isPlaying=!1,this}connect(){if(this.filters.length>0){this.source.connect(this.filters[0]);for(let t=1,e=this.filters.length;t<e;t++)this.filters[t-1].connect(this.filters[t]);this.filters[this.filters.length-1].connect(this.getOutput())}else this.source.connect(this.getOutput());return this._connected=!0,this}disconnect(){if(this._connected!==!1){if(this.filters.length>0){this.source.disconnect(this.filters[0]);for(let t=1,e=this.filters.length;t<e;t++)this.filters[t-1].disconnect(this.filters[t]);this.filters[this.filters.length-1].disconnect(this.getOutput())}else this.source.disconnect(this.getOutput());return this._connected=!1,this}}getFilters(){return this.filters}setFilters(t){return t||(t=[]),this._connected===!0?(this.disconnect(),this.filters=t.slice(),this.connect()):this.filters=t.slice(),this}setDetune(t){return this.detune=t,this.isPlaying===!0&&this.source.detune!==void 0&&this.source.detune.setTargetAtTime(this.detune,this.context.currentTime,.01),this}getDetune(){return this.detune}getFilter(){return this.getFilters()[0]}setFilter(t){return this.setFilters(t?[t]:[])}setPlaybackRate(t){if(this.hasPlaybackControl===!1){Rt("Audio: this Audio has no playback control.");return}return this.playbackRate=t,this.isPlaying===!0&&this.source.playbackRate.setTargetAtTime(this.playbackRate,this.context.currentTime,.01),this}getPlaybackRate(){return this.playbackRate}onEnded(){this.isPlaying=!1,this._progress=0}getLoop(){return this.hasPlaybackControl===!1?(Rt("Audio: this Audio has no playback control."),!1):this.loop}setLoop(t){if(this.hasPlaybackControl===!1){Rt("Audio: this Audio has no playback control.");return}return this.loop=t,this.isPlaying===!0&&(this.source.loop=this.loop),this}setLoopStart(t){return this.loopStart=t,this}setLoopEnd(t){return this.loopEnd=t,this}getVolume(){return this.gain.gain.value}setVolume(t){return this.gain.gain.setTargetAtTime(t,this.context.currentTime,.01),this}copy(t,e){return super.copy(t,e),t.sourceType!=="buffer"?(Rt("Audio: Audio source type cannot be copied."),this):(this.autoplay=t.autoplay,this.buffer=t.buffer,this.detune=t.detune,this.loop=t.loop,this.loopStart=t.loopStart,this.loopEnd=t.loopEnd,this.offset=t.offset,this.duration=t.duration,this.playbackRate=t.playbackRate,this.hasPlaybackControl=t.hasPlaybackControl,this.sourceType=t.sourceType,this.filters=t.filters.slice(),this)}clone(t){return new this.constructor(this.listener).copy(this,t)}},Ys=new L,Nx=new _e,eb=new L,$s=new L,Uf=class extends Wc{constructor(t){super(t),this.panner=this.context.createPanner(),this.panner.panningModel="HRTF",this.panner.connect(this.gain)}connect(){return super.connect(),this.panner.connect(this.gain),this}disconnect(){return super.disconnect(),this.panner.disconnect(this.gain),this}getOutput(){return this.panner}getRefDistance(){return this.panner.refDistance}setRefDistance(t){return this.panner.refDistance=t,this}getRolloffFactor(){return this.panner.rolloffFactor}setRolloffFactor(t){return this.panner.rolloffFactor=t,this}getDistanceModel(){return this.panner.distanceModel}setDistanceModel(t){return this.panner.distanceModel=t,this}getMaxDistance(){return this.panner.maxDistance}setMaxDistance(t){return this.panner.maxDistance=t,this}setDirectionalCone(t,e,n){return this.panner.coneInnerAngle=t,this.panner.coneOuterAngle=e,this.panner.coneOuterGain=n,this}updateMatrixWorld(t){if(super.updateMatrixWorld(t),this.hasPlaybackControl===!0&&this.isPlaying===!1)return;this.matrixWorld.decompose(Ys,Nx,eb),$s.set(0,0,1).applyQuaternion(Nx);let e=this.panner;if(e.positionX){let n=this.context.currentTime+this.listener.timeDelta;e.positionX.linearRampToValueAtTime(Ys.x,n),e.positionY.linearRampToValueAtTime(Ys.y,n),e.positionZ.linearRampToValueAtTime(Ys.z,n),e.orientationX.linearRampToValueAtTime($s.x,n),e.orientationY.linearRampToValueAtTime($s.y,n),e.orientationZ.linearRampToValueAtTime($s.z,n)}else e.setPosition(Ys.x,Ys.y,Ys.z),e.setOrientation($s.x,$s.y,$s.z)}},Bf=class{constructor(t,e=2048){this.analyser=t.context.createAnalyser(),this.analyser.fftSize=e,this.data=new Uint8Array(this.analyser.frequencyBinCount),t.getOutput().connect(this.analyser)}getFrequencyData(){return this.analyser.getByteFrequencyData(this.data),this.data}getAverageFrequency(){let t=0,e=this.getFrequencyData();for(let n=0;n<e.length;n++)t+=e[n];return t/e.length}},Xc=class{constructor(t,e,n){this.binding=t,this.valueSize=n;let r,s,o;switch(e){case"quaternion":r=this._slerp,s=this._slerpAdditive,o=this._setAdditiveIdentityQuaternion,this.buffer=new Float64Array(n*6),this._workIndex=5;break;case"string":case"bool":r=this._select,s=this._select,o=this._setAdditiveIdentityOther,this.buffer=new Array(n*5);break;default:r=this._lerp,s=this._lerpAdditive,o=this._setAdditiveIdentityNumeric,this.buffer=new Float64Array(n*5)}this._mixBufferRegion=r,this._mixBufferRegionAdditive=s,this._setIdentity=o,this._origIndex=3,this._addIndex=4,this.cumulativeWeight=0,this.cumulativeWeightAdditive=0,this.useCount=0,this.referenceCount=0}accumulate(t,e){let n=this.buffer,r=this.valueSize,s=t*r+r,o=this.cumulativeWeight;if(o===0){for(let a=0;a!==r;++a)n[s+a]=n[a];o=e}else{o+=e;let a=e/o;this._mixBufferRegion(n,s,0,a,r)}this.cumulativeWeight=o}accumulateAdditive(t){let e=this.buffer,n=this.valueSize,r=n*this._addIndex;this.cumulativeWeightAdditive===0&&this._setIdentity(),this._mixBufferRegionAdditive(e,r,0,t,n),this.cumulativeWeightAdditive+=t}apply(t){let e=this.valueSize,n=this.buffer,r=t*e+e,s=this.cumulativeWeight,o=this.cumulativeWeightAdditive,a=this.binding;if(this.cumulativeWeight=0,this.cumulativeWeightAdditive=0,s<1){let l=e*this._origIndex;this._mixBufferRegion(n,r,l,1-s,e)}o>0&&this._mixBufferRegionAdditive(n,r,this._addIndex*e,1,e);for(let l=e,c=e+e;l!==c;++l)if(n[l]!==n[l+e]){a.setValue(n,r);break}}saveOriginalState(){let t=this.binding,e=this.buffer,n=this.valueSize,r=n*this._origIndex;t.getValue(e,r);for(let s=n,o=r;s!==o;++s)e[s]=e[r+s%n];this._setIdentity(),this.cumulativeWeight=0,this.cumulativeWeightAdditive=0}restoreOriginalState(){let t=this.valueSize*3;this.binding.setValue(this.buffer,t)}_setAdditiveIdentityNumeric(){let t=this._addIndex*this.valueSize,e=t+this.valueSize;for(let n=t;n<e;n++)this.buffer[n]=0}_setAdditiveIdentityQuaternion(){this._setAdditiveIdentityNumeric(),this.buffer[this._addIndex*this.valueSize+3]=1}_setAdditiveIdentityOther(){let t=this._origIndex*this.valueSize,e=this._addIndex*this.valueSize;for(let n=0;n<this.valueSize;n++)this.buffer[e+n]=this.buffer[t+n]}_select(t,e,n,r,s){if(r>=.5)for(let o=0;o!==s;++o)t[e+o]=t[n+o]}_slerp(t,e,n,r){_e.slerpFlat(t,e,t,e,t,n,r)}_slerpAdditive(t,e,n,r,s){let o=this._workIndex*s;_e.multiplyQuaternionsFlat(t,o,t,e,t,n),_e.slerpFlat(t,e,t,e,t,o,r)}_lerp(t,e,n,r,s){let o=1-r;for(let a=0;a!==s;++a){let l=e+a;t[l]=t[l]*o+t[n+a]*r}}_lerpAdditive(t,e,n,r,s){for(let o=0;o!==s;++o){let a=e+o;t[a]=t[a]+t[n+o]*r}}},e0="\\[\\]\\.:\\/",nb=new RegExp("["+e0+"]","g"),n0="[^"+e0+"]",ib="[^"+e0.replace("\\.","")+"]",rb=/((?:WC+[\/:])*)/.source.replace("WC",n0),sb=/(WCOD+)?/.source.replace("WCOD",ib),ob=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",n0),ab=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",n0),lb=new RegExp("^"+rb+sb+ob+ab+"$"),cb=["material","materials","bones","map"],lm=class{constructor(t,e,n){let r=n||Fe.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,r)}getValue(t,e){this.bind();let n=this._targetGroup.nCachedObjects_,r=this._bindings[n];r!==void 0&&r.getValue(t,e)}setValue(t,e){let n=this._bindings;for(let r=this._targetGroup.nCachedObjects_,s=n.length;r!==s;++r)n[r].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].unbind()}},Fe=class i{constructor(t,e,n){this.path=e,this.parsedPath=n||i.parseTrackName(e),this.node=i.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,n){return t&&t.isAnimationObjectGroup?new i.Composite(t,e,n):new i(t,e,n)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(nb,"")}static parseTrackName(t){let e=lb.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let n={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},r=n.nodeName&&n.nodeName.lastIndexOf(".");if(r!==void 0&&r!==-1){let s=n.nodeName.substring(r+1);cb.indexOf(s)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=s)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return n}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let n=t.skeleton.getBoneByName(e);if(n!==void 0)return n}if(t.children){let n=function(s){for(let o=0;o<s.length;o++){let a=s[o];if(a.name===e||a.uuid===e)return a;let l=n(a.children);if(l)return l}return null},r=n(t.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)t[e++]=n[r]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,n=e.objectName,r=e.propertyName,s=e.propertyIndex;if(t||(t=i.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Rt("PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let c=e.objectIndex;switch(n){case"materials":if(!t.material){Kt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){Kt("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){Kt("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){Kt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){Kt("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[n]===void 0){Kt("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[n]}if(c!==void 0){if(t[c]===void 0){Kt("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let o=t[r];if(o===void 0){let c=e.nodeName;Kt("PropertyBinding: Trying to update property for track: "+c+"."+r+" but it wasn't found.",t);return}let a=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?a=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(s!==void 0){if(r==="morphTargetInfluences"){if(!t.geometry){Kt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){Kt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[s]!==void 0&&(s=t.morphTargetDictionary[s])}l=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=s}else o.fromArray!==void 0&&o.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(l=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=r;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Fe.Composite=lm;Fe.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Fe.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Fe.prototype.GetterByBindingType=[Fe.prototype._getValue_direct,Fe.prototype._getValue_array,Fe.prototype._getValue_arrayElement,Fe.prototype._getValue_toArray];Fe.prototype.SetterByBindingTypeAndVersioning=[[Fe.prototype._setValue_direct,Fe.prototype._setValue_direct_setNeedsUpdate,Fe.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Fe.prototype._setValue_array,Fe.prototype._setValue_array_setNeedsUpdate,Fe.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Fe.prototype._setValue_arrayElement,Fe.prototype._setValue_arrayElement_setNeedsUpdate,Fe.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Fe.prototype._setValue_fromArray,Fe.prototype._setValue_fromArray_setNeedsUpdate,Fe.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Of=class{constructor(){this.isAnimationObjectGroup=!0,this.uuid=Ci(),this._objects=Array.prototype.slice.call(arguments),this.nCachedObjects_=0;let t={};this._indicesByUUID=t;for(let n=0,r=arguments.length;n!==r;++n)t[arguments[n].uuid]=n;this._paths=[],this._parsedPaths=[],this._bindings=[],this._bindingsIndicesByPath={};let e=this;this.stats={objects:{get total(){return e._objects.length},get inUse(){return this.total-e.nCachedObjects_}},get bindingsPerObject(){return e._bindings.length}}}add(){let t=this._objects,e=this._indicesByUUID,n=this._paths,r=this._parsedPaths,s=this._bindings,o=s.length,a,l=t.length,c=this.nCachedObjects_;for(let h=0,u=arguments.length;h!==u;++h){let f=arguments[h],d=f.uuid,p=e[d];if(p===void 0){p=l++,e[d]=p,t.push(f);for(let v=0,g=o;v!==g;++v)s[v].push(new Fe(f,n[v],r[v]))}else if(p<c){a=t[p];let v=--c,g=t[v];e[g.uuid]=p,t[p]=g,e[d]=v,t[v]=f;for(let m=0,w=o;m!==w;++m){let M=s[m],_=M[v],x=M[p];M[p]=_,x===void 0&&(x=new Fe(f,n[m],r[m])),M[v]=x}}else t[p]!==a&&Kt("AnimationObjectGroup: Different objects with the same UUID detected. Clean the caches or recreate your infrastructure when reloading scenes.")}this.nCachedObjects_=c}remove(){let t=this._objects,e=this._indicesByUUID,n=this._bindings,r=n.length,s=this.nCachedObjects_;for(let o=0,a=arguments.length;o!==a;++o){let l=arguments[o],c=l.uuid,h=e[c];if(h!==void 0&&h>=s){let u=s++,f=t[u];e[f.uuid]=h,t[h]=f,e[c]=u,t[u]=l;for(let d=0,p=r;d!==p;++d){let v=n[d],g=v[u],m=v[h];v[h]=g,v[u]=m}}}this.nCachedObjects_=s}uncache(){let t=this._objects,e=this._indicesByUUID,n=this._bindings,r=n.length,s=this.nCachedObjects_,o=t.length;for(let a=0,l=arguments.length;a!==l;++a){let c=arguments[a],h=c.uuid,u=e[h];if(u!==void 0)if(delete e[h],u<s){let f=--s,d=t[f],p=--o,v=t[p];u!==f&&(e[d.uuid]=u),t[u]=d,f!==p&&(e[v.uuid]=f),t[f]=v,t.pop();for(let g=0,m=r;g!==m;++g){let w=n[g],M=w[f],_=w[p];w[u]=M,w[f]=_,w.pop()}}else{let f=--o,d=t[f];u!==f&&(e[d.uuid]=u),t[u]=d,t.pop();for(let p=0,v=r;p!==v;++p){let g=n[p];g[u]=g[f],g.pop()}}}this.nCachedObjects_=s}subscribe_(t,e){let n=this._bindingsIndicesByPath,r=n[t],s=this._bindings;if(r!==void 0)return s[r];let o=this._paths,a=this._parsedPaths,l=this._objects,c=l.length,h=this.nCachedObjects_,u=new Array(c);r=s.length,n[t]=r,o.push(t),a.push(e),s.push(u);for(let f=h,d=l.length;f!==d;++f){let p=l[f];u[f]=new Fe(p,t,e)}return u}unsubscribe_(t){let e=this._bindingsIndicesByPath,n=e[t];if(n!==void 0){let r=this._paths,s=this._parsedPaths,o=this._bindings,a=o.length-1,l=o[a],c=r[a];e[c]=n,o[n]=l,o.pop(),s[n]=s[a],s.pop(),r[n]=r[a],r.pop()}}},qc=class{constructor(t,e,n=null,r=e.blendMode){this._mixer=t,this._clip=e,this._localRoot=n,this.blendMode=r;let s=e.tracks,o=s.length,a=new Array(o),l={endingStart:fs,endingEnd:fs};for(let c=0;c!==o;++c){let h=s[c].createInterpolant(null);a[c]=h,h.settings=l}this._interpolantSettings=l,this._interpolants=a,this._propertyBindings=new Array(o),this._cacheIndex=null,this._byClipCacheIndex=null,this._timeScaleInterpolant=null,this._restoreTimeScale=null,this._weightInterpolant=null,this.loop=Um,this._loopCount=-1,this._startTime=null,this.time=0,this.timeScale=1,this._effectiveTimeScale=1,this.weight=1,this._effectiveWeight=1,this.repetitions=1/0,this.paused=!1,this.enabled=!0,this.clampWhenFinished=!1,this.zeroSlopeAtStart=!0,this.zeroSlopeAtEnd=!0}play(){return this._mixer._activateAction(this),this}stop(){return this._mixer._deactivateAction(this),this.reset()}reset(){return this.paused=!1,this.enabled=!0,this.time=0,this._loopCount=-1,this._startTime=null,this.stopFading().stopWarping()}isRunning(){return this.enabled&&!this.paused&&this.timeScale!==0&&this._startTime===null&&this._mixer._isActiveAction(this)}isScheduled(){return this._mixer._isActiveAction(this)}startAt(t){return this._startTime=t,this}setLoop(t,e){return this.loop=t,this.repetitions=e,this}setEffectiveWeight(t){return this.weight=t,this._effectiveWeight=this.enabled?t:0,this.stopFading()}getEffectiveWeight(){return this._effectiveWeight}fadeIn(t){return this._scheduleFading(t,0,1)}fadeOut(t){return this._scheduleFading(t,1,0)}crossFadeFrom(t,e,n=!1){if(t.fadeOut(e),this.fadeIn(e),n===!0){let r=this._clip.duration,s=t._clip.duration,o=s/r,a=r/s;t._restoreTimeScale=t.timeScale,this._restoreTimeScale=this.timeScale,t.warp(1,o,e),this.warp(a,1,e)}return this}crossFadeTo(t,e,n=!1){return t.crossFadeFrom(this,e,n)}stopFading(){let t=this._weightInterpolant;return t!==null&&(this._weightInterpolant=null,this._mixer._takeBackControlInterpolant(t)),this}setEffectiveTimeScale(t){return this.timeScale=t,this._effectiveTimeScale=this.paused?0:t,this.stopWarping()}getEffectiveTimeScale(){return this._effectiveTimeScale}setDuration(t){return this.timeScale=this._clip.duration/t,this.stopWarping()}syncWith(t){return this.time=t.time,this.timeScale=t.timeScale,this.stopWarping()}halt(t){return this.warp(this._effectiveTimeScale,0,t)}warp(t,e,n){let r=this._mixer,s=r.time,o=this.timeScale,a=this._timeScaleInterpolant;a===null&&(a=r._lendControlInterpolant(),this._timeScaleInterpolant=a);let l=a.parameterPositions,c=a.sampleValues;return l[0]=s,l[1]=s+n,c[0]=t/o,c[1]=e/o,this}stopWarping(){let t=this._timeScaleInterpolant;return t!==null&&(this._timeScaleInterpolant=null,this._mixer._takeBackControlInterpolant(t)),this._restoreTimeScale=null,this}getMixer(){return this._mixer}getClip(){return this._clip}getRoot(){return this._localRoot||this._mixer._root}_update(t,e,n,r){if(!this.enabled){this._updateWeight(t);return}let s=this._startTime;if(s!==null){let l=(t-s)*n;l<0||n===0?e=0:(this._startTime=null,e=n*l)}e*=this._updateTimeScale(t);let o=this._updateTime(e),a=this._updateWeight(t);if(a>0){let l=this._interpolants,c=this._propertyBindings;switch(this.blendMode){case Td:for(let h=0,u=l.length;h!==u;++h)l[h].evaluate(o),c[h].accumulateAdditive(a);break;case Lh:default:for(let h=0,u=l.length;h!==u;++h)l[h].evaluate(o),c[h].accumulate(r,a)}}}_updateWeight(t){let e=0;if(this.enabled){e=this.weight;let n=this._weightInterpolant;if(n!==null){let r=n.evaluate(t)[0];e*=r,t>n.parameterPositions[1]&&(this.stopFading(),r===0&&(this.enabled=!1))}}return this._effectiveWeight=e,e}_updateTimeScale(t){let e=0;if(!this.paused){e=this.timeScale;let n=this._timeScaleInterpolant;if(n!==null){let r=n.evaluate(t)[0];e*=r,t>n.parameterPositions[1]&&(e===0?this.paused=!0:(this._restoreTimeScale!==null&&(e=this._restoreTimeScale),this.timeScale=e),this.stopWarping())}}return this._effectiveTimeScale=e,e}_updateTime(t){let e=this._clip.duration,n=this.loop,r=this.time+t,s=this._loopCount,o=n===Bm;if(t===0)return s===-1?r:o&&(s&1)===1?e-r:r;if(n===Fm){s===-1&&(this._loopCount=0,this._setEndings(!0,!0,!1));t:{if(r>=e)r=e;else if(r<0)r=0;else{this.time=r;break t}this.clampWhenFinished?this.paused=!0:this.enabled=!1,this.time=r,this._mixer.dispatchEvent({type:"finished",action:this,direction:t<0?-1:1})}}else{if(s===-1&&(t>=0?(s=0,this._setEndings(!0,this.repetitions===0,o)):this._setEndings(this.repetitions===0,!0,o)),r>=e||r<0){let a=Math.floor(r/e);r-=e*a,s+=Math.abs(a);let l=this.repetitions-s;if(l<=0)this.clampWhenFinished?this.paused=!0:this.enabled=!1,r=t>0?e:0,this.time=r,this._mixer.dispatchEvent({type:"finished",action:this,direction:t>0?1:-1});else{if(l===1){let c=t<0;this._setEndings(c,!c,o)}else this._setEndings(!1,!1,o);this._loopCount=s,this.time=r,this._mixer.dispatchEvent({type:"loop",action:this,loopDelta:a})}}else this._loopCount=s,this.time=r;if(o&&(s&1)===1)return e-r}return r}_setEndings(t,e,n){let r=this._interpolantSettings;n?(r.endingStart=ds,r.endingEnd=ds):(t?r.endingStart=this.zeroSlopeAtStart?ds:fs:r.endingStart=ha,e?r.endingEnd=this.zeroSlopeAtEnd?ds:fs:r.endingEnd=ha)}_scheduleFading(t,e,n){let r=this._mixer,s=r.time,o=this._weightInterpolant;o===null&&(o=r._lendControlInterpolant(),this._weightInterpolant=o);let a=o.parameterPositions,l=o.sampleValues;return a[0]=s,l[0]=e,a[1]=s+t,l[1]=n,this}},hb=new Float32Array(1),zf=class extends yi{constructor(t){super(),this._root=t,this._initMemoryManager(),this._accuIndex=0,this.time=0,this.timeScale=1,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}_bindAction(t,e){let n=t._localRoot||this._root,r=t._clip.tracks,s=r.length,o=t._propertyBindings,a=t._interpolants,l=n.uuid,c=this._bindingsByRootAndName,h=c[l];h===void 0&&(h={},c[l]=h);for(let u=0;u!==s;++u){let f=r[u],d=f.name,p=h[d];if(p!==void 0)++p.referenceCount,o[u]=p;else{if(p=o[u],p!==void 0){p._cacheIndex===null&&(++p.referenceCount,this._addInactiveBinding(p,l,d));continue}let v=e&&e._propertyBindings[u].binding.parsedPath;p=new Xc(Fe.create(n,d,v),f.ValueTypeName,f.getValueSize()),++p.referenceCount,this._addInactiveBinding(p,l,d),o[u]=p}a[u].resultBuffer=p.buffer}}_activateAction(t){if(!this._isActiveAction(t)){if(t._cacheIndex===null){let n=(t._localRoot||this._root).uuid,r=t._clip.uuid,s=this._actionsByClip[r];this._bindAction(t,s&&s.knownActions[0]),this._addInactiveAction(t,r,n)}let e=t._propertyBindings;for(let n=0,r=e.length;n!==r;++n){let s=e[n];s.useCount++===0&&(this._lendBinding(s),s.saveOriginalState())}this._lendAction(t)}}_deactivateAction(t){if(this._isActiveAction(t)){let e=t._propertyBindings;for(let n=0,r=e.length;n!==r;++n){let s=e[n];--s.useCount===0&&(s.restoreOriginalState(),this._takeBackBinding(s))}this._takeBackAction(t)}}_initMemoryManager(){this._actions=[],this._nActiveActions=0,this._actionsByClip={},this._bindings=[],this._nActiveBindings=0,this._bindingsByRootAndName={},this._controlInterpolants=[],this._nActiveControlInterpolants=0;let t=this;this.stats={actions:{get total(){return t._actions.length},get inUse(){return t._nActiveActions}},bindings:{get total(){return t._bindings.length},get inUse(){return t._nActiveBindings}},controlInterpolants:{get total(){return t._controlInterpolants.length},get inUse(){return t._nActiveControlInterpolants}}}}_isActiveAction(t){let e=t._cacheIndex;return e!==null&&e<this._nActiveActions}_addInactiveAction(t,e,n){let r=this._actions,s=this._actionsByClip,o=s[e];if(o===void 0)o={knownActions:[t],actionByRoot:{}},t._byClipCacheIndex=0,s[e]=o;else{let a=o.knownActions;t._byClipCacheIndex=a.length,a.push(t)}t._cacheIndex=r.length,r.push(t),o.actionByRoot[n]=t}_removeInactiveAction(t){let e=this._actions,n=e[e.length-1],r=t._cacheIndex;n._cacheIndex=r,e[r]=n,e.pop(),t._cacheIndex=null;let s=t._clip.uuid,o=this._actionsByClip,a=o[s],l=a.knownActions,c=l[l.length-1],h=t._byClipCacheIndex;c._byClipCacheIndex=h,l[h]=c,l.pop(),t._byClipCacheIndex=null;let u=a.actionByRoot,f=(t._localRoot||this._root).uuid;delete u[f],l.length===0&&delete o[s],this._removeInactiveBindingsForAction(t)}_removeInactiveBindingsForAction(t){let e=t._propertyBindings;for(let n=0,r=e.length;n!==r;++n){let s=e[n];--s.referenceCount===0&&this._removeInactiveBinding(s)}}_lendAction(t){let e=this._actions,n=t._cacheIndex,r=this._nActiveActions++,s=e[r];t._cacheIndex=r,e[r]=t,s._cacheIndex=n,e[n]=s}_takeBackAction(t){let e=this._actions,n=t._cacheIndex,r=--this._nActiveActions,s=e[r];t._cacheIndex=r,e[r]=t,s._cacheIndex=n,e[n]=s}_addInactiveBinding(t,e,n){let r=this._bindingsByRootAndName,s=this._bindings,o=r[e];o===void 0&&(o={},r[e]=o),o[n]=t,t._cacheIndex=s.length,s.push(t)}_removeInactiveBinding(t){let e=this._bindings,n=t.binding,r=n.rootNode.uuid,s=n.path,o=this._bindingsByRootAndName,a=o[r],l=e[e.length-1],c=t._cacheIndex;l._cacheIndex=c,e[c]=l,e.pop(),delete a[s],Object.keys(a).length===0&&delete o[r]}_lendBinding(t){let e=this._bindings,n=t._cacheIndex,r=this._nActiveBindings++,s=e[r];t._cacheIndex=r,e[r]=t,s._cacheIndex=n,e[n]=s}_takeBackBinding(t){let e=this._bindings,n=t._cacheIndex,r=--this._nActiveBindings,s=e[r];t._cacheIndex=r,e[r]=t,s._cacheIndex=n,e[n]=s}_lendControlInterpolant(){let t=this._controlInterpolants,e=this._nActiveControlInterpolants++,n=t[e];return n===void 0&&(n=new Pa(new Float32Array(2),new Float32Array(2),1,hb),n.__cacheIndex=e,t[e]=n),n}_takeBackControlInterpolant(t){let e=this._controlInterpolants,n=t.__cacheIndex,r=--this._nActiveControlInterpolants,s=e[r];t.__cacheIndex=r,e[r]=t,s.__cacheIndex=n,e[n]=s}clipAction(t,e,n){let r=e||this._root,s=r.uuid,o=typeof t=="string"?bs.findByName(r,t):t,a=o!==null?o.uuid:t,l=this._actionsByClip[a],c=null;if(n===void 0&&(o!==null?n=o.blendMode:n=Lh),l!==void 0){let u=l.actionByRoot[s];if(u!==void 0&&u.blendMode===n)return u;c=l.knownActions[0],o===null&&(o=c._clip)}if(o===null)return null;let h=new qc(this,o,e,n);return this._bindAction(h,c),this._addInactiveAction(h,a,s),h}existingAction(t,e){let n=e||this._root,r=n.uuid,s=typeof t=="string"?bs.findByName(n,t):t,o=s?s.uuid:t,a=this._actionsByClip[o];return a!==void 0&&a.actionByRoot[r]||null}stopAllAction(){let t=this._actions,e=this._nActiveActions;for(let n=e-1;n>=0;--n)t[n].stop();return this}update(t){t*=this.timeScale;let e=this._actions,n=this._nActiveActions,r=this.time+=t,s=Math.sign(t),o=this._accuIndex^=1;for(let c=0;c!==n;++c)e[c]._update(r,t,s,o);let a=this._bindings,l=this._nActiveBindings;for(let c=0;c!==l;++c)a[c].apply(o);return this}setTime(t){this.time=0;for(let e=0;e<this._actions.length;e++)this._actions[e].time=0;return this.update(t)}getRoot(){return this._root}uncacheClip(t){let e=this._actions,n=t.uuid,r=this._actionsByClip,s=r[n];if(s!==void 0){let o=s.knownActions;for(let a=0,l=o.length;a!==l;++a){let c=o[a];this._deactivateAction(c);let h=c._cacheIndex,u=e[e.length-1];c._cacheIndex=null,c._byClipCacheIndex=null,u._cacheIndex=h,e[h]=u,e.pop(),this._removeInactiveBindingsForAction(c)}delete r[n]}}uncacheRoot(t){let e=t.uuid,n=this._actionsByClip;for(let o in n){let a=n[o].actionByRoot,l=a[e];l!==void 0&&(this._deactivateAction(l),this._removeInactiveAction(l))}let r=this._bindingsByRootAndName,s=r[e];if(s!==void 0)for(let o in s){let a=s[o];a.restoreOriginalState(),this._removeInactiveBinding(a)}}uncacheAction(t,e){let n=this.existingAction(t,e);n!==null&&(this._deactivateAction(n),this._removeInactiveAction(n))}},kf=class extends pa{constructor(t=1,e=1,n=1,r={}){super(t,e,r),this.isRenderTarget3D=!0,this.depth=n;for(let s=0;s<this.textures.length;s++){let o=new js(null,t,e,n);o.isRenderTargetTexture=!0,o.renderTarget=this,this.textures[s]=o}this._setTextureOptions(r)}},Hf=class i{constructor(t){this.value=t}clone(){return new i(this.value.clone===void 0?this.value:this.value.clone())}},ub=0,Gf=class extends yi{constructor(){super(),this.isUniformsGroup=!0,Object.defineProperty(this,"id",{value:ub++}),this.name="",this.usage=Nh,this.uniforms=[]}add(t){return this.uniforms.push(t),this}remove(t){let e=this.uniforms.indexOf(t);return e!==-1&&this.uniforms.splice(e,1),this}setName(t){return this.name=t,this}setUsage(t){return this.usage=t,this}dispose(){this.dispatchEvent({type:"dispose"})}copy(t){this.name=t.name,this.usage=t.usage;let e=t.uniforms;this.uniforms.length=0;for(let n=0,r=e.length;n<r;n++){let s=Array.isArray(e[n])?e[n]:[e[n]];for(let o=0;o<s.length;o++)this.uniforms.push(s[o].clone())}return this}clone(){return new this.constructor().copy(this)}},Vf=class extends gs{constructor(t,e,n=1){super(t,e),this.isInstancedInterleavedBuffer=!0,this.meshPerAttribute=n}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}clone(t){let e=super.clone(t);return e.meshPerAttribute=this.meshPerAttribute,e}toJSON(t){let e=super.toJSON(t);return e.isInstancedInterleavedBuffer=!0,e.meshPerAttribute=this.meshPerAttribute,e}},Wf=class{constructor(t,e,n,r,s,o=!1){this.isGLBufferAttribute=!0,this.name="",this.buffer=t,this.type=e,this.itemSize=n,this.elementSize=r,this.count=s,this.normalized=o,this.version=0}set needsUpdate(t){t===!0&&this.version++}setBuffer(t){return this.buffer=t,this}setType(t,e){return this.type=t,this.elementSize=e,this}setItemSize(t){return this.itemSize=t,this}setCount(t){return this.count=t,this}},Fx=new Gt,Xf=class{constructor(t,e,n=0,r=1/0){this.ray=new Xr(t,e),this.near=n,this.far=r,this.camera=null,this.layers=new Qs,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(t,e){this.ray.set(t,e)}setFromCamera(t,e){e.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(t.x,t.y,.5).unproject(e).sub(this.ray.origin).normalize(),this.camera=e):e.isOrthographicCamera?(this.ray.origin.set(t.x,t.y,e.projectionMatrix.elements[14]).unproject(e),this.ray.direction.set(0,0,-1).transformDirection(e.matrixWorld),this.camera=e):Kt("Raycaster: Unsupported camera type: "+e.type)}setFromXRController(t){return Fx.identity().extractRotation(t.matrixWorld),this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(Fx),this}intersectObject(t,e=!0,n=[]){return cm(t,this,n,e),n.sort(Ux),n}intersectObjects(t,e=!0,n=[]){for(let r=0,s=t.length;r<s;r++)cm(t[r],this,n,e);return n.sort(Ux),n}};function Ux(i,t){return i.distance-t.distance}function cm(i,t,e,n){let r=!0;if(i.layers.test(t.layers)&&i.raycast(t,e)===!1&&(r=!1),r===!0&&n===!0){let s=i.children;for(let o=0,a=s.length;o<a;o++)cm(s[o],t,e,!0)}}var qf=class{constructor(t=!0){this.autoStart=t,this.startTime=0,this.oldTime=0,this.elapsedTime=0,this.running=!1,Rt("Clock: This module has been deprecated. Please use THREE.Timer instead.")}start(){this.startTime=performance.now(),this.oldTime=this.startTime,this.elapsedTime=0,this.running=!0}stop(){this.getElapsedTime(),this.running=!1,this.autoStart=!1}getElapsedTime(){return this.getDelta(),this.elapsedTime}getDelta(){let t=0;if(this.autoStart&&!this.running)return this.start(),0;if(this.running){let e=performance.now();t=(e-this.oldTime)/1e3,this.oldTime=e,this.elapsedTime+=t}return t}},Yf=class{constructor(t=1,e=0,n=0){this.radius=t,this.phi=e,this.theta=n}set(t,e,n){return this.radius=t,this.phi=e,this.theta=n,this}copy(t){return this.radius=t.radius,this.phi=t.phi,this.theta=t.theta,this}makeSafe(){return this.phi=ne(this.phi,1e-6,Math.PI-1e-6),this}setFromVector3(t){return this.setFromCartesianCoords(t.x,t.y,t.z)}setFromCartesianCoords(t,e,n){return this.radius=Math.sqrt(t*t+e*e+n*n),this.radius===0?(this.theta=0,this.phi=0):(this.theta=Math.atan2(t,n),this.phi=Math.acos(ne(e/this.radius,-1,1))),this}clone(){return new this.constructor().copy(this)}},$f=class{constructor(t=1,e=0,n=0){this.radius=t,this.theta=e,this.y=n}set(t,e,n){return this.radius=t,this.theta=e,this.y=n,this}copy(t){return this.radius=t.radius,this.theta=t.theta,this.y=t.y,this}setFromVector3(t){return this.setFromCartesianCoords(t.x,t.y,t.z)}setFromCartesianCoords(t,e,n){return this.radius=Math.sqrt(t*t+n*n),this.theta=Math.atan2(t,n),this.y=e,this}clone(){return new this.constructor().copy(this)}},a0=class a0{constructor(t,e,n,r){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,n,r)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let n=0;n<4;n++)this.elements[n]=t[n+e];return this}set(t,e,n,r){let s=this.elements;return s[0]=t,s[2]=e,s[1]=n,s[3]=r,this}};a0.prototype.isMatrix2=!0;var Zf=a0,Bx=new et,Yc=class{constructor(t=new et(1/0,1/0),e=new et(-1/0,-1/0)){this.isBox2=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=Bx.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=1/0,this.max.x=this.max.y=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y}getCenter(t){return this.isEmpty()?t.set(0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Bx).distanceTo(t)}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}},Ox=new L,tf=new L,ra=new L,sa=new L,Zp=new L,fb=new L,db=new L,Kf=class{constructor(t=new L,e=new L){this.start=t,this.end=e}set(t,e){return this.start.copy(t),this.end.copy(e),this}copy(t){return this.start.copy(t.start),this.end.copy(t.end),this}getCenter(t){return t.addVectors(this.start,this.end).multiplyScalar(.5)}delta(t){return t.subVectors(this.end,this.start)}distanceSq(){return this.start.distanceToSquared(this.end)}distance(){return this.start.distanceTo(this.end)}at(t,e){return this.delta(e).multiplyScalar(t).add(this.start)}closestPointToPointParameter(t,e){Ox.subVectors(t,this.start),tf.subVectors(this.end,this.start);let n=tf.dot(tf);if(n===0)return 0;let s=tf.dot(Ox)/n;return e&&(s=ne(s,0,1)),s}closestPointToPoint(t,e,n){let r=this.closestPointToPointParameter(t,e);return this.delta(n).multiplyScalar(r).add(this.start)}distanceSqToLine3(t,e=fb,n=db){let r=10000000000000001e-32,s,o,a=this.start,l=t.start,c=this.end,h=t.end;ra.subVectors(c,a),sa.subVectors(h,l),Zp.subVectors(a,l);let u=ra.dot(ra),f=sa.dot(sa),d=sa.dot(Zp);if(u<=r&&f<=r)return e.copy(a),n.copy(l),e.sub(n),e.dot(e);if(u<=r)s=0,o=d/f,o=ne(o,0,1);else{let p=ra.dot(Zp);if(f<=r)o=0,s=ne(-p/u,0,1);else{let v=ra.dot(sa),g=u*f-v*v;g!==0?s=ne((v*d-p*f)/g,0,1):s=0,o=(v*s+d)/f,o<0?(o=0,s=ne(-p/u,0,1)):o>1&&(o=1,s=ne((v-p)/u,0,1))}}return e.copy(a).addScaledVector(ra,s),n.copy(l).addScaledVector(sa,o),e.distanceToSquared(n)}applyMatrix4(t){return this.start.applyMatrix4(t),this.end.applyMatrix4(t),this}equals(t){return t.start.equals(this.start)&&t.end.equals(this.end)}clone(){return new this.constructor().copy(this)}},zx=new L,Jf=class extends Se{constructor(t,e){super(),this.light=t,this.matrixAutoUpdate=!1,this.color=e,this.type="SpotLightHelper";let n=new Pt,r=[0,0,0,0,0,1,0,0,0,1,0,1,0,0,0,-1,0,1,0,0,0,0,1,1,0,0,0,0,-1,1];for(let o=0,a=1,l=32;o<l;o++,a++){let c=o/l*Math.PI*2,h=a/l*Math.PI*2;r.push(Math.cos(c),Math.sin(c),1,Math.cos(h),Math.sin(h),1)}n.setAttribute("position",new ct(r,3));let s=new Dn({fog:!1,toneMapped:!1});this.cone=new Ii(n,s),this.add(this.cone),this.update()}dispose(){super.dispose(),this.cone.geometry.dispose(),this.cone.material.dispose()}update(){this.light.updateWorldMatrix(!0,!1),this.light.target.updateWorldMatrix(!0,!1),this.parent?(this.parent.updateWorldMatrix(!0),this.matrix.copy(this.parent.matrixWorld).invert().multiply(this.light.matrixWorld)):this.matrix.copy(this.light.matrixWorld),this.matrixWorldNeedsUpdate=!0;let t=this.light.distance?this.light.distance:1e3,e=t*Math.tan(this.light.angle);this.cone.scale.set(e,e,t),zx.setFromMatrixPosition(this.light.target.matrixWorld),this.cone.lookAt(zx),this.color!==void 0?this.cone.material.color.set(this.color):this.cone.material.color.copy(this.light.color)}},us=new L,ef=new Gt,Kp=new Gt,jf=class extends Ii{constructor(t){let e=Kv(t),n=new Pt,r=[],s=[];for(let c=0;c<e.length;c++){let h=e[c];h.parent&&h.parent.isBone&&(r.push(0,0,0),r.push(0,0,0),s.push(0,0,0),s.push(0,0,0))}n.setAttribute("position",new ct(r,3)),n.setAttribute("color",new ct(s,3));let o=new Dn({vertexColors:!0,depthTest:!1,depthWrite:!1,toneMapped:!1,transparent:!0});super(n,o),this.isSkeletonHelper=!0,this.type="SkeletonHelper",this.root=t,this.bones=e,this.matrix=t.matrixWorld,this.matrixAutoUpdate=!1;let a=new ot(255),l=new ot(65280);this.setColors(a,l)}updateMatrixWorld(t){let e=this.bones,n=this.geometry,r=n.getAttribute("position");Kp.copy(this.root.matrixWorld).invert();for(let s=0,o=0;s<e.length;s++){let a=e[s];a.parent&&a.parent.isBone&&(ef.multiplyMatrices(Kp,a.matrixWorld),us.setFromMatrixPosition(ef),r.setXYZ(o,us.x,us.y,us.z),ef.multiplyMatrices(Kp,a.parent.matrixWorld),us.setFromMatrixPosition(ef),r.setXYZ(o+1,us.x,us.y,us.z),o+=2)}n.getAttribute("position").needsUpdate=!0,super.updateMatrixWorld(t)}setColors(t,e){let r=this.geometry.getAttribute("color");for(let s=0;s<r.count;s+=2)r.setXYZ(s,t.r,t.g,t.b),r.setXYZ(s+1,e.r,e.g,e.b);return r.needsUpdate=!0,this}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}};function Kv(i){let t=[];i.isBone===!0&&t.push(i);for(let e=0;e<i.children.length;e++)t.push(...Kv(i.children[e]));return t}var Qf=class extends It{constructor(t,e,n){let r=new Zn(e,4,2),s=new Pn({wireframe:!0,fog:!1,toneMapped:!1});super(r,s),this.light=t,this.color=n,this.type="PointLightHelper",this.matrix=this.light.matrixWorld,this.matrixAutoUpdate=!1,this.update()}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}update(){this.matrixWorldNeedsUpdate=!0,this.light.updateWorldMatrix(!0,!1),this.color!==void 0?this.material.color.set(this.color):this.material.color.copy(this.light.color)}},pb=new L,kx=new ot,Hx=new ot,td=class extends Se{constructor(t,e,n){super(),this.light=t,this.matrix=t.matrixWorld,this.matrixAutoUpdate=!1,this.color=n,this.type="HemisphereLightHelper";let r=new Ca(e);r.rotateY(Math.PI*.5),this.material=new Pn({wireframe:!0,fog:!1,toneMapped:!1}),this.color===void 0&&(this.material.vertexColors=!0);let s=r.getAttribute("position"),o=new Float32Array(s.count*3);r.setAttribute("color",new le(o,3)),this.add(new It(r,this.material)),this.update()}dispose(){super.dispose(),this.children[0].geometry.dispose(),this.children[0].material.dispose()}update(){let t=this.children[0];if(this.color!==void 0)this.material.color.set(this.color);else{let e=t.geometry.getAttribute("color");kx.copy(this.light.color),Hx.copy(this.light.groundColor);for(let n=0,r=e.count;n<r;n++){let s=n<r/2?kx:Hx;e.setXYZ(n,s.r,s.g,s.b)}e.needsUpdate=!0}this.matrixWorldNeedsUpdate=!0,this.light.updateWorldMatrix(!0,!1),t.lookAt(pb.setFromMatrixPosition(this.light.matrixWorld).negate())}},ed=class extends Ii{constructor(t=10,e=10,n=4473924,r=8947848){n=new ot(n),r=new ot(r);let s=e/2,o=t/e,a=t/2,l=[],c=[];for(let f=0,d=0,p=-a;f<=e;f++,p+=o){l.push(-a,0,p,a,0,p),l.push(p,0,-a,p,0,a);let v=f===s?n:r;v.toArray(c,d),d+=3,v.toArray(c,d),d+=3,v.toArray(c,d),d+=3,v.toArray(c,d),d+=3}let h=new Pt;h.setAttribute("position",new ct(l,3)),h.setAttribute("color",new ct(c,3));let u=new Dn({vertexColors:!0,toneMapped:!1});super(h,u),this.type="GridHelper"}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},nd=class extends Ii{constructor(t=10,e=16,n=8,r=64,s=4473924,o=8947848){s=new ot(s),o=new ot(o);let a=[],l=[];if(e>1)for(let u=0;u<e;u++){let f=u/e*(Math.PI*2),d=Math.sin(f)*t,p=Math.cos(f)*t;a.push(0,0,0),a.push(d,0,p);let v=u&1?s:o;l.push(v.r,v.g,v.b),l.push(v.r,v.g,v.b)}for(let u=0;u<n;u++){let f=u&1?s:o,d=t-t/n*u;for(let p=0;p<r;p++){let v=p/r*(Math.PI*2),g=Math.sin(v)*d,m=Math.cos(v)*d;a.push(g,0,m),l.push(f.r,f.g,f.b),v=(p+1)/r*(Math.PI*2),g=Math.sin(v)*d,m=Math.cos(v)*d,a.push(g,0,m),l.push(f.r,f.g,f.b)}}let c=new Pt;c.setAttribute("position",new ct(a,3)),c.setAttribute("color",new ct(l,3));let h=new Dn({vertexColors:!0,toneMapped:!1});super(c,h),this.type="PolarGridHelper"}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},Gx=new L,nf=new L,Vx=new L,id=class extends Se{constructor(t,e,n){super(),this.light=t,this.matrix=t.matrixWorld,this.matrixAutoUpdate=!1,this.color=n,this.type="DirectionalLightHelper",e===void 0&&(e=1);let r=new Pt;r.setAttribute("position",new ct([-e,e,0,e,e,0,e,-e,0,-e,-e,0,-e,e,0],3));let s=new Dn({fog:!1,toneMapped:!1});this.lightPlane=new lr(r,s),this.add(this.lightPlane),r=new Pt,r.setAttribute("position",new ct([0,0,0,0,0,1],3)),this.targetLine=new lr(r,s),this.add(this.targetLine),this.update()}dispose(){super.dispose(),this.lightPlane.geometry.dispose(),this.lightPlane.material.dispose(),this.targetLine.geometry.dispose(),this.targetLine.material.dispose()}update(){this.matrixWorldNeedsUpdate=!0,this.light.updateWorldMatrix(!0,!1),this.light.target.updateWorldMatrix(!0,!1),Gx.setFromMatrixPosition(this.light.matrixWorld),nf.setFromMatrixPosition(this.light.target.matrixWorld),Vx.subVectors(nf,Gx),this.lightPlane.lookAt(nf),this.color!==void 0?(this.lightPlane.material.color.set(this.color),this.targetLine.material.color.set(this.color)):(this.lightPlane.material.color.copy(this.light.color),this.targetLine.material.color.copy(this.light.color)),this.targetLine.lookAt(nf),this.targetLine.scale.z=Vx.length()}},rf=new L,sn=new po,rd=class extends Ii{constructor(t){let e=new Pt,n=new Dn({color:16777215,vertexColors:!0,toneMapped:!1}),r=[],s=[],o={};a("n1","n2"),a("n2","n4"),a("n4","n3"),a("n3","n1"),a("f1","f2"),a("f2","f4"),a("f4","f3"),a("f3","f1"),a("n1","f1"),a("n2","f2"),a("n3","f3"),a("n4","f4"),a("p","n1"),a("p","n2"),a("p","n3"),a("p","n4"),a("u1","u2"),a("u2","u3"),a("u3","u1"),a("c","t"),a("p","c"),a("cn1","cn2"),a("cn3","cn4"),a("cf1","cf2"),a("cf3","cf4");function a(p,v){l(p),l(v)}function l(p){r.push(0,0,0),s.push(0,0,0),o[p]===void 0&&(o[p]=[]),o[p].push(r.length/3-1)}e.setAttribute("position",new ct(r,3)),e.setAttribute("color",new ct(s,3)),super(e,n),this.type="CameraHelper",this.camera=t,this.camera.updateProjectionMatrix&&this.camera.updateProjectionMatrix(),this.matrix=t.matrixWorld,this.matrixAutoUpdate=!1,this.pointMap=o,this.update();let c=new ot(16755200),h=new ot(16711680),u=new ot(43775),f=new ot(16777215),d=new ot(3355443);this.setColors(c,h,u,f,d)}setColors(t,e,n,r,s){let a=this.geometry.getAttribute("color");return a.setXYZ(0,t.r,t.g,t.b),a.setXYZ(1,t.r,t.g,t.b),a.setXYZ(2,t.r,t.g,t.b),a.setXYZ(3,t.r,t.g,t.b),a.setXYZ(4,t.r,t.g,t.b),a.setXYZ(5,t.r,t.g,t.b),a.setXYZ(6,t.r,t.g,t.b),a.setXYZ(7,t.r,t.g,t.b),a.setXYZ(8,t.r,t.g,t.b),a.setXYZ(9,t.r,t.g,t.b),a.setXYZ(10,t.r,t.g,t.b),a.setXYZ(11,t.r,t.g,t.b),a.setXYZ(12,t.r,t.g,t.b),a.setXYZ(13,t.r,t.g,t.b),a.setXYZ(14,t.r,t.g,t.b),a.setXYZ(15,t.r,t.g,t.b),a.setXYZ(16,t.r,t.g,t.b),a.setXYZ(17,t.r,t.g,t.b),a.setXYZ(18,t.r,t.g,t.b),a.setXYZ(19,t.r,t.g,t.b),a.setXYZ(20,t.r,t.g,t.b),a.setXYZ(21,t.r,t.g,t.b),a.setXYZ(22,t.r,t.g,t.b),a.setXYZ(23,t.r,t.g,t.b),a.setXYZ(24,e.r,e.g,e.b),a.setXYZ(25,e.r,e.g,e.b),a.setXYZ(26,e.r,e.g,e.b),a.setXYZ(27,e.r,e.g,e.b),a.setXYZ(28,e.r,e.g,e.b),a.setXYZ(29,e.r,e.g,e.b),a.setXYZ(30,e.r,e.g,e.b),a.setXYZ(31,e.r,e.g,e.b),a.setXYZ(32,n.r,n.g,n.b),a.setXYZ(33,n.r,n.g,n.b),a.setXYZ(34,n.r,n.g,n.b),a.setXYZ(35,n.r,n.g,n.b),a.setXYZ(36,n.r,n.g,n.b),a.setXYZ(37,n.r,n.g,n.b),a.setXYZ(38,r.r,r.g,r.b),a.setXYZ(39,r.r,r.g,r.b),a.setXYZ(40,s.r,s.g,s.b),a.setXYZ(41,s.r,s.g,s.b),a.setXYZ(42,s.r,s.g,s.b),a.setXYZ(43,s.r,s.g,s.b),a.setXYZ(44,s.r,s.g,s.b),a.setXYZ(45,s.r,s.g,s.b),a.setXYZ(46,s.r,s.g,s.b),a.setXYZ(47,s.r,s.g,s.b),a.setXYZ(48,s.r,s.g,s.b),a.setXYZ(49,s.r,s.g,s.b),a.needsUpdate=!0,this}update(){let t=this.geometry,e=this.pointMap,n=1,r=1,s,o;if(sn.projectionMatrixInverse.copy(this.camera.projectionMatrixInverse),this.camera.reversedDepth===!0)s=1,o=0;else if(this.camera.coordinateSystem===_i)s=-1,o=1;else if(this.camera.coordinateSystem===ps)s=0,o=1;else throw new Error("THREE.CameraHelper.update(): Invalid coordinate system: "+this.camera.coordinateSystem);un("c",e,t,sn,0,0,s),un("t",e,t,sn,0,0,o),un("n1",e,t,sn,-n,-r,s),un("n2",e,t,sn,n,-r,s),un("n3",e,t,sn,-n,r,s),un("n4",e,t,sn,n,r,s),un("f1",e,t,sn,-n,-r,o),un("f2",e,t,sn,n,-r,o),un("f3",e,t,sn,-n,r,o),un("f4",e,t,sn,n,r,o),un("u1",e,t,sn,n*.7,r*1.1,s),un("u2",e,t,sn,-n*.7,r*1.1,s),un("u3",e,t,sn,0,r*2,s),un("cf1",e,t,sn,-n,0,o),un("cf2",e,t,sn,n,0,o),un("cf3",e,t,sn,0,-r,o),un("cf4",e,t,sn,0,r,o),un("cn1",e,t,sn,-n,0,s),un("cn2",e,t,sn,n,0,s),un("cn3",e,t,sn,0,-r,s),un("cn4",e,t,sn,0,r,s),t.getAttribute("position").needsUpdate=!0}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}};function un(i,t,e,n,r,s,o){rf.set(r,s,o).unproject(n);let a=t[i];if(a!==void 0){let l=e.getAttribute("position");for(let c=0,h=a.length;c<h;c++)l.setXYZ(a[c],rf.x,rf.y,rf.z)}}var sf=new fn,sd=class extends Ii{constructor(t,e=16776960){let n=new Uint16Array([0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7]),r=new Float32Array(24),s=new Pt;s.setIndex(new le(n,1)),s.setAttribute("position",new le(r,3)),super(s,new Dn({color:e,toneMapped:!1})),this.object=t,this.type="BoxHelper",this.matrixAutoUpdate=!1,this.update()}update(){if(this.object!==void 0&&sf.setFromObject(this.object),sf.isEmpty())return;let t=sf.min,e=sf.max,n=this.geometry.attributes.position,r=n.array;r[0]=e.x,r[1]=e.y,r[2]=e.z,r[3]=t.x,r[4]=e.y,r[5]=e.z,r[6]=t.x,r[7]=t.y,r[8]=e.z,r[9]=e.x,r[10]=t.y,r[11]=e.z,r[12]=e.x,r[13]=e.y,r[14]=t.z,r[15]=t.x,r[16]=e.y,r[17]=t.z,r[18]=t.x,r[19]=t.y,r[20]=t.z,r[21]=e.x,r[22]=t.y,r[23]=t.z,n.needsUpdate=!0,this.geometry.computeBoundingSphere()}setFromObject(t){return this.object=t,this.update(),this}copy(t,e){return super.copy(t,e),this.object=t.object,this}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},od=class extends Ii{constructor(t,e=16776960){let n=new Uint16Array([0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7]),r=[1,1,1,-1,1,1,-1,-1,1,1,-1,1,1,1,-1,-1,1,-1,-1,-1,-1,1,-1,-1],s=new Pt;s.setIndex(new le(n,1)),s.setAttribute("position",new ct(r,3)),super(s,new Dn({color:e,toneMapped:!1})),this.box=t,this.type="Box3Helper",this.geometry.computeBoundingSphere()}updateMatrixWorld(t){let e=this.box;e.isEmpty()||(e.getCenter(this.position),e.getSize(this.scale),this.scale.multiplyScalar(.5),super.updateMatrixWorld(t))}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},ad=class extends lr{constructor(t,e=1,n=16776960){let r=n,s=[1,-1,0,-1,1,0,-1,-1,0,1,1,0,-1,1,0,-1,-1,0,1,-1,0,1,1,0],o=new Pt;o.setAttribute("position",new ct(s,3)),o.computeBoundingSphere(),super(o,new Dn({color:r,toneMapped:!1})),this.type="PlaneHelper",this.plane=t,this.size=e;let a=[1,1,0,-1,1,0,-1,-1,0,1,1,0,-1,-1,0,1,-1,0],l=new Pt;l.setAttribute("position",new ct(a,3)),l.computeBoundingSphere(),this.add(new It(l,new Pn({color:r,opacity:.2,transparent:!0,depthWrite:!1,toneMapped:!1})))}updateMatrixWorld(t){this.position.set(0,0,0),this.scale.set(.5*this.size,.5*this.size,1),this.lookAt(this.plane.normal),this.translateZ(-this.plane.constant),super.updateMatrixWorld(t)}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose(),this.children[0].geometry.dispose(),this.children[0].material.dispose()}},Wx=new L,of,Jp,ld=class extends Se{constructor(t=new L(0,0,1),e=new L(0,0,0),n=1,r=16776960,s=n*.2,o=s*.2){super(),this.type="ArrowHelper",of===void 0&&(of=new Pt,of.setAttribute("position",new ct([0,0,0,0,1,0],3)),Jp=new hi(.5,1,5,1),Jp.translate(0,-.5,0)),this.position.copy(e),this.line=new lr(of,new Dn({color:r,toneMapped:!1})),this.line.matrixAutoUpdate=!1,this.add(this.line),this.cone=new It(Jp,new Pn({color:r,toneMapped:!1})),this.cone.matrixAutoUpdate=!1,this.add(this.cone),this.setDirection(t),this.setLength(n,s,o)}setDirection(t){if(t.y>.99999)this.quaternion.set(0,0,0,1);else if(t.y<-.99999)this.quaternion.set(1,0,0,0);else{Wx.set(t.z,0,-t.x).normalize();let e=Math.acos(t.y);this.quaternion.setFromAxisAngle(Wx,e)}}setLength(t,e=t*.2,n=e*.2){this.line.scale.set(1,Math.max(1e-4,t-e),1),this.line.updateMatrix(),this.cone.scale.set(n,e,n),this.cone.position.y=t,this.cone.updateMatrix()}setColor(t){this.line.material.color.set(t),this.cone.material.color.set(t)}copy(t){return super.copy(t,!1),this.line.copy(t.line),this.cone.copy(t.cone),this}dispose(){super.dispose(),this.line.geometry.dispose(),this.line.material.dispose(),this.cone.geometry.dispose(),this.cone.material.dispose()}},cd=class extends Ii{constructor(t=1){let e=[0,0,0,t,0,0,0,0,0,0,t,0,0,0,0,0,0,t],n=[1,0,0,1,.6,0,0,1,0,.6,1,0,0,0,1,0,.6,1],r=new Pt;r.setAttribute("position",new ct(e,3)),r.setAttribute("color",new ct(n,3));let s=new Dn({vertexColors:!0,toneMapped:!1});super(r,s),this.type="AxesHelper"}setColors(t,e,n){let r=new ot,s=this.geometry.attributes.color.array;return r.set(t),r.toArray(s,0),r.toArray(s,3),r.set(e),r.toArray(s,6),r.toArray(s,9),r.set(n),r.toArray(s,12),r.toArray(s,15),this.geometry.attributes.color.needsUpdate=!0,this}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},hd=class{constructor(){this.type="ShapePath",this.color=new ot,this.subPaths=[],this.currentPath=null,this.userData={}}moveTo(t,e){return this.currentPath=new vs,this.subPaths.push(this.currentPath),this.currentPath.moveTo(t,e),this}lineTo(t,e){return this.currentPath.lineTo(t,e),this}quadraticCurveTo(t,e,n,r){return this.currentPath.quadraticCurveTo(t,e,n,r),this}bezierCurveTo(t,e,n,r,s,o){return this.currentPath.bezierCurveTo(t,e,n,r,s,o),this}splineThru(t){return this.currentPath.splineThru(t),this}toShapes(){function t(l,c){let h=!1,u=c.length;for(let f=0,d=u-1;f<u;d=f++){let p=c[f],v=c[d];p.y>l.y!=v.y>l.y&&l.x<(v.x-p.x)*(l.y-p.y)/(v.y-p.y)+p.x&&(h=!h)}return h}function e(l,c){let h=c.getCenter(new et);if(t(h,l))return h;let u=h.y,f=[],d=l.length;for(let p=0;p<d;p++){let v=l[p],g=l[(p+1)%d];if(v.y>u!=g.y>u){let m=v.x+(u-v.y)*(g.x-v.x)/(g.y-v.y);f.push(m)}}return f.length>1&&(f.sort((p,v)=>p-v),h.x=(f[0]+f[1])/2),h}let n=this.userData.style&&this.userData.style.fillRule||"nonzero";n!=="nonzero"&&n!=="evenodd"&&(Rt('Fill-rule "'+n+'" is not supported, falling back to "nonzero".'),n="nonzero");let r=n==="nonzero"?(l=>l!==0):(l=>(l&1)!==0),s=[];for(let l of this.subPaths){let c=l.getPoints();if(c.length<3)continue;let h=Gi.area(c);if(h===0)continue;let u=new Yc;for(let f=0;f<c.length;f++)u.expandByPoint(c[f]);s.push({subPath:l,points:c,boundingBox:u,interiorPoint:e(c,u),absArea:Math.abs(h),winding:h<0?-1:1,container:null,exclude:!1,role:null})}s.sort((l,c)=>c.absArea-l.absArea);for(let l=0;l<s.length;l++){let c=s[l],h=0;for(let u=l-1;u>=0;u--){let f=s[u];if(f.boundingBox.containsBox(c.boundingBox)&&t(c.interiorPoint,f.points)){c.container=f.exclude?f.container:f,h=f.winding,c.winding+=h;break}}r(c.winding)===r(h)&&(c.exclude=!0)}for(let l of s)l.exclude||(l.role=l.container===null||l.container.role==="hole"?"outer":"hole");let o=[],a=new Map;for(let l of s){if(l.exclude||l.role!=="outer")continue;let c=new _s;c.curves=l.subPath.curves,o.push(c),a.set(l,c)}for(let l of s){if(l.exclude||l.role!=="hole")continue;let c=a.get(l.container);if(!c)continue;let h=new vs;h.curves=l.subPath.curves,c.holes.push(h)}return o}},ud=class extends yi{constructor(t,e=null){super(),this.object=t,this.domElement=e,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(t){this.domElement!==null&&this.disconnect(),this.domElement=t}disconnect(){}dispose(){}update(){}};function mb(i,t){let e=i.image&&i.image.width?i.image.width/i.image.height:1;return e>t?(i.repeat.x=1,i.repeat.y=e/t,i.offset.x=0,i.offset.y=(1-i.repeat.y)/2):(i.repeat.x=t/e,i.repeat.y=1,i.offset.x=(1-i.repeat.x)/2,i.offset.y=0),i}function gb(i,t){let e=i.image&&i.image.width?i.image.width/i.image.height:1;return e>t?(i.repeat.x=t/e,i.repeat.y=1,i.offset.x=(1-i.repeat.x)/2,i.offset.y=0):(i.repeat.x=1,i.repeat.y=e/t,i.offset.x=0,i.offset.y=(1-i.repeat.y)/2),i}function xb(i){return i.repeat.x=1,i.repeat.y=1,i.offset.x=0,i.offset.y=0,i}function Cd(i,t,e,n){let r=vb(n);switch(e){case wd:return i*t;case jc:return i*t/r.components*r.byteLength;case Za:return i*t/r.components*r.byteLength;case Qr:return i*t*2/r.components*r.byteLength;case Qc:return i*t*2/r.components*r.byteLength;case Ed:return i*t*3/r.components*r.byteLength;case Mn:return i*t*4/r.components*r.byteLength;case th:return i*t*4/r.components*r.byteLength;case Ka:case Ja:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case ja:case Qa:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case nh:case rh:return Math.max(i,16)*Math.max(t,8)/4;case eh:case ih:return Math.max(i,8)*Math.max(t,8)/2;case sh:case oh:case lh:case ch:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case ah:case tl:case hh:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case uh:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case fh:return Math.floor((i+4)/5)*Math.floor((t+3)/4)*16;case dh:return Math.floor((i+4)/5)*Math.floor((t+4)/5)*16;case ph:return Math.floor((i+5)/6)*Math.floor((t+4)/5)*16;case mh:return Math.floor((i+5)/6)*Math.floor((t+5)/6)*16;case gh:return Math.floor((i+7)/8)*Math.floor((t+4)/5)*16;case xh:return Math.floor((i+7)/8)*Math.floor((t+5)/6)*16;case vh:return Math.floor((i+7)/8)*Math.floor((t+7)/8)*16;case _h:return Math.floor((i+9)/10)*Math.floor((t+4)/5)*16;case yh:return Math.floor((i+9)/10)*Math.floor((t+5)/6)*16;case Mh:return Math.floor((i+9)/10)*Math.floor((t+7)/8)*16;case bh:return Math.floor((i+9)/10)*Math.floor((t+9)/10)*16;case Sh:return Math.floor((i+11)/12)*Math.floor((t+9)/10)*16;case wh:return Math.floor((i+11)/12)*Math.floor((t+11)/12)*16;case Eh:case Th:case Ah:return Math.ceil(i/4)*Math.ceil(t/4)*16;case Rh:case Ch:return Math.ceil(i/4)*Math.ceil(t/4)*8;case el:case Ih:return Math.ceil(i/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function vb(i){switch(i){case An:case yd:return{byteLength:1,components:1};case Mo:case Md:case ln:return{byteLength:2,components:1};case Kc:case Jc:return{byteLength:2,components:4};case Di:case Zc:case yn:return{byteLength:4,components:1};case bd:case Sd:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}var fd=class{static contain(t,e){return mb(t,e)}static cover(t,e){return gb(t,e)}static fill(t){return xb(t)}static getByteLength(t,e,n,r){return Cd(t,e,n,r)}};typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"186"}}));typeof window<"u"&&(window.__THREE__?Rt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="186");function v_(){let i=null,t=!1,e=null,n=null;function r(s,o){n=i.requestAnimationFrame(r),e(s,o)}return{start:function(){t!==!0&&e!==null&&i!==null&&(n=i.requestAnimationFrame(r),t=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),t=!1},setAnimationLoop:function(s){e=s},setContext:function(s){i=s}}}function _b(i){let t=new WeakMap;function e(a,l){let c=a.array,h=a.usage,u=c.byteLength,f=i.createBuffer();i.bindBuffer(l,f),i.bufferData(l,c,h),a.onUploadCallback();let d;if(c instanceof Float32Array)d=i.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)d=i.HALF_FLOAT;else if(c instanceof Uint16Array)a.isFloat16BufferAttribute?d=i.HALF_FLOAT:d=i.UNSIGNED_SHORT;else if(c instanceof Int16Array)d=i.SHORT;else if(c instanceof Uint32Array)d=i.UNSIGNED_INT;else if(c instanceof Int32Array)d=i.INT;else if(c instanceof Int8Array)d=i.BYTE;else if(c instanceof Uint8Array)d=i.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)d=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:f,type:d,bytesPerElement:c.BYTES_PER_ELEMENT,version:a.version,size:u}}function n(a,l,c){let h=l.array,u=l.updateRanges;if(i.bindBuffer(c,a),u.length===0)i.bufferSubData(c,0,h);else{u.sort((d,p)=>d.start-p.start);let f=0;for(let d=1;d<u.length;d++){let p=u[f],v=u[d];v.start<=p.start+p.count+1?p.count=Math.max(p.count,v.start+v.count-p.start):(++f,u[f]=v)}u.length=f+1;for(let d=0,p=u.length;d<p;d++){let v=u[d];i.bufferSubData(c,v.start*h.BYTES_PER_ELEMENT,h,v.start,v.count)}l.clearUpdateRanges()}l.onUploadCallback()}function r(a){return a.isInterleavedBufferAttribute&&(a=a.data),t.get(a)}function s(a){a.isInterleavedBufferAttribute&&(a=a.data);let l=t.get(a);l&&(i.deleteBuffer(l.buffer),t.delete(a))}function o(a,l){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){let h=t.get(a);(!h||h.version<a.version)&&t.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}let c=t.get(a);if(c===void 0)t.set(a,e(a,l));else if(c.version<a.version){if(c.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(c.buffer,a,l),c.version=a.version}}return{get:r,remove:s,update:o}}var yb=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Mb=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,bb=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Sb=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,wb=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Eb=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Tb=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Ab=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Rb=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Cb=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Ib=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Lb=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Pb=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Db=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Nb=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Fb=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Ub=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Bb=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Ob=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,zb=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,kb=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,Hb=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,Gb=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,Vb=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Wb=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,Xb=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,qb=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Yb=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,$b=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Zb=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Kb="gl_FragColor = linearToOutputTexel( gl_FragColor );",Jb=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,jb=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,Qb=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
#endif`,tS=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,eS=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,nS=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,iS=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,rS=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,sS=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,oS=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,aS=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lS=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,cS=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,hS=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,uS=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,fS=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureCubeUV( envMap, envMapRotation * retroVec, roughness );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_CUBE_UV
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,dS=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,pS=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,mS=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,gS=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,xS=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,vS=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,_S=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#ifdef USE_LIGHT_PROBES_GRID
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		irradiance += getLightProbeGridIrradiance( probeWorldPos, probeWorldNormal );
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,yS=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,MS=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,bS=`#ifdef USE_LIGHT_PROBES_GRID
uniform highp sampler3D probesSH;
uniform vec3 probesMin;
uniform vec3 probesMax;
uniform vec3 probesResolution;
vec3 getLightProbeGridIrradiance( vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 resMinusOne = res - 1.0;
	vec3 probeSpacing = gridRange / resMinusOne;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.0, 1.0 );
	uvw = uvw * resMinusOne / res + 0.5 / res;
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,SS=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,wS=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,ES=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,TS=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,AS=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,RS=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,CS=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,IS=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,LS=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,PS=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,DS=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,NS=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,FS=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,US=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,BS=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,OS=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,zS=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,kS=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,HS=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,GS=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,VS=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,WS=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,XS=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,qS=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,YS=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,$S=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,ZS=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,KS=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,JS=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,jS=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,QS=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,t2=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,e2=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,n2=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += shadowBias;
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float radius = shadowRadius * texelSize.x;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float dp = ( shadowCameraNear * ( shadowCameraFar - viewSpaceZ ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp -= shadowBias;
			#else
				float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp += shadowBias;
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			vec2 sample0 = vogelDiskSample( 0, 5, phi );
			vec2 sample1 = vogelDiskSample( 1, 5, phi );
			vec2 sample2 = vogelDiskSample( 2, 5, phi );
			vec2 sample3 = vogelDiskSample( 3, 5, phi );
			vec2 sample4 = vogelDiskSample( 4, 5, phi );
			shadow = (
				texture( shadowMap, vec4( bd3D + ( tangent * sample0.x + bitangent * sample0.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample1.x + bitangent * sample1.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample2.x + bitangent * sample2.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample3.x + bitangent * sample3.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample4.x + bitangent * sample4.y ) * texelSize, dp ) )
			) * 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,i2=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,r2=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,s2=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,o2=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,a2=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,l2=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,c2=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,h2=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,u2=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,f2=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,d2=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,p2=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,m2=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,g2=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,x2=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,v2=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,_2=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,y2=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,M2=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,b2=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,S2=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,w2=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,E2=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,T2=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,A2=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,R2=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,C2=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,I2=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,L2=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,P2=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,D2=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,N2=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,F2=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,U2=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,B2=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,O2=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,z2=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,k2=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,H2=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,G2=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,V2=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,W2=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,X2=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,q2=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Y2=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,$2=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,Z2=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,K2=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,J2=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,j2=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Q2=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,jt={alphahash_fragment:yb,alphahash_pars_fragment:Mb,alphamap_fragment:bb,alphamap_pars_fragment:Sb,alphatest_fragment:wb,alphatest_pars_fragment:Eb,aomap_fragment:Tb,aomap_pars_fragment:Ab,batching_pars_vertex:Rb,batching_vertex:Cb,begin_vertex:Ib,beginnormal_vertex:Lb,bsdfs:Pb,iridescence_fragment:Db,bumpmap_pars_fragment:Nb,clipping_planes_fragment:Fb,clipping_planes_pars_fragment:Ub,clipping_planes_pars_vertex:Bb,clipping_planes_vertex:Ob,color_fragment:zb,color_pars_fragment:kb,color_pars_vertex:Hb,color_vertex:Gb,common:Vb,cube_uv_reflection_fragment:Wb,defaultnormal_vertex:Xb,displacementmap_pars_vertex:qb,displacementmap_vertex:Yb,emissivemap_fragment:$b,emissivemap_pars_fragment:Zb,colorspace_fragment:Kb,colorspace_pars_fragment:Jb,envmap_fragment:jb,envmap_common_pars_fragment:Qb,envmap_pars_fragment:tS,envmap_pars_vertex:eS,envmap_physical_pars_fragment:fS,envmap_vertex:nS,fog_vertex:iS,fog_pars_vertex:rS,fog_fragment:sS,fog_pars_fragment:oS,gradientmap_pars_fragment:aS,lightmap_pars_fragment:lS,lights_lambert_fragment:cS,lights_lambert_pars_fragment:hS,lights_pars_begin:uS,lights_toon_fragment:dS,lights_toon_pars_fragment:pS,lights_phong_fragment:mS,lights_phong_pars_fragment:gS,lights_physical_fragment:xS,lights_physical_pars_fragment:vS,lights_fragment_begin:_S,lights_fragment_maps:yS,lights_fragment_end:MS,lightprobes_pars_fragment:bS,logdepthbuf_fragment:SS,logdepthbuf_pars_fragment:wS,logdepthbuf_pars_vertex:ES,logdepthbuf_vertex:TS,map_fragment:AS,map_pars_fragment:RS,map_particle_fragment:CS,map_particle_pars_fragment:IS,metalnessmap_fragment:LS,metalnessmap_pars_fragment:PS,morphinstance_vertex:DS,morphcolor_vertex:NS,morphnormal_vertex:FS,morphtarget_pars_vertex:US,morphtarget_vertex:BS,normal_fragment_begin:OS,normal_fragment_maps:zS,normal_pars_fragment:kS,normal_pars_vertex:HS,normal_vertex:GS,normalmap_pars_fragment:VS,clearcoat_normal_fragment_begin:WS,clearcoat_normal_fragment_maps:XS,clearcoat_pars_fragment:qS,iridescence_pars_fragment:YS,opaque_fragment:$S,packing:ZS,premultiplied_alpha_fragment:KS,project_vertex:JS,dithering_fragment:jS,dithering_pars_fragment:QS,roughnessmap_fragment:t2,roughnessmap_pars_fragment:e2,shadowmap_pars_fragment:n2,shadowmap_pars_vertex:i2,shadowmap_vertex:r2,shadowmask_pars_fragment:s2,skinbase_vertex:o2,skinning_pars_vertex:a2,skinning_vertex:l2,skinnormal_vertex:c2,specularmap_fragment:h2,specularmap_pars_fragment:u2,tonemapping_fragment:f2,tonemapping_pars_fragment:d2,transmission_fragment:p2,transmission_pars_fragment:m2,uv_pars_fragment:g2,uv_pars_vertex:x2,uv_vertex:v2,worldpos_vertex:_2,background_vert:y2,background_frag:M2,backgroundCube_vert:b2,backgroundCube_frag:S2,cube_vert:w2,cube_frag:E2,depth_vert:T2,depth_frag:A2,distance_vert:R2,distance_frag:C2,equirect_vert:I2,equirect_frag:L2,linedashed_vert:P2,linedashed_frag:D2,meshbasic_vert:N2,meshbasic_frag:F2,meshlambert_vert:U2,meshlambert_frag:B2,meshmatcap_vert:O2,meshmatcap_frag:z2,meshnormal_vert:k2,meshnormal_frag:H2,meshphong_vert:G2,meshphong_frag:V2,meshphysical_vert:W2,meshphysical_frag:X2,meshtoon_vert:q2,meshtoon_frag:Y2,points_vert:$2,points_frag:Z2,shadow_vert:K2,shadow_frag:J2,sprite_vert:j2,sprite_frag:Q2},Lt={common:{diffuse:{value:new ot(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new re},alphaMap:{value:null},alphaMapTransform:{value:new re},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new re}},envmap:{envMap:{value:null},envMapRotation:{value:new re},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new re}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new re}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new re},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new re},normalScale:{value:new et(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new re},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new re}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new re}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new re}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new ot(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:null},probesMin:{value:new L},probesMax:{value:new L},probesResolution:{value:new L}},points:{diffuse:{value:new ot(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new re},alphaTest:{value:0},uvTransform:{value:new re}},sprite:{diffuse:{value:new ot(16777215)},opacity:{value:1},center:{value:new et(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new re},alphaMap:{value:null},alphaMapTransform:{value:new re},alphaTest:{value:0}}},dr={basic:{uniforms:Kn([Lt.common,Lt.specularmap,Lt.envmap,Lt.aomap,Lt.lightmap,Lt.fog]),vertexShader:jt.meshbasic_vert,fragmentShader:jt.meshbasic_frag},lambert:{uniforms:Kn([Lt.common,Lt.specularmap,Lt.envmap,Lt.aomap,Lt.lightmap,Lt.emissivemap,Lt.bumpmap,Lt.normalmap,Lt.displacementmap,Lt.fog,Lt.lights,{emissive:{value:new ot(0)},envMapIntensity:{value:1}}]),vertexShader:jt.meshlambert_vert,fragmentShader:jt.meshlambert_frag},phong:{uniforms:Kn([Lt.common,Lt.specularmap,Lt.envmap,Lt.aomap,Lt.lightmap,Lt.emissivemap,Lt.bumpmap,Lt.normalmap,Lt.displacementmap,Lt.fog,Lt.lights,{emissive:{value:new ot(0)},specular:{value:new ot(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:jt.meshphong_vert,fragmentShader:jt.meshphong_frag},standard:{uniforms:Kn([Lt.common,Lt.envmap,Lt.aomap,Lt.lightmap,Lt.emissivemap,Lt.bumpmap,Lt.normalmap,Lt.displacementmap,Lt.roughnessmap,Lt.metalnessmap,Lt.fog,Lt.lights,{emissive:{value:new ot(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:jt.meshphysical_vert,fragmentShader:jt.meshphysical_frag},toon:{uniforms:Kn([Lt.common,Lt.aomap,Lt.lightmap,Lt.emissivemap,Lt.bumpmap,Lt.normalmap,Lt.displacementmap,Lt.gradientmap,Lt.fog,Lt.lights,{emissive:{value:new ot(0)}}]),vertexShader:jt.meshtoon_vert,fragmentShader:jt.meshtoon_frag},matcap:{uniforms:Kn([Lt.common,Lt.bumpmap,Lt.normalmap,Lt.displacementmap,Lt.fog,{matcap:{value:null}}]),vertexShader:jt.meshmatcap_vert,fragmentShader:jt.meshmatcap_frag},points:{uniforms:Kn([Lt.points,Lt.fog]),vertexShader:jt.points_vert,fragmentShader:jt.points_frag},dashed:{uniforms:Kn([Lt.common,Lt.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:jt.linedashed_vert,fragmentShader:jt.linedashed_frag},depth:{uniforms:Kn([Lt.common,Lt.displacementmap]),vertexShader:jt.depth_vert,fragmentShader:jt.depth_frag},normal:{uniforms:Kn([Lt.common,Lt.bumpmap,Lt.normalmap,Lt.displacementmap,{opacity:{value:1}}]),vertexShader:jt.meshnormal_vert,fragmentShader:jt.meshnormal_frag},sprite:{uniforms:Kn([Lt.sprite,Lt.fog]),vertexShader:jt.sprite_vert,fragmentShader:jt.sprite_frag},background:{uniforms:{uvTransform:{value:new re},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:jt.background_vert,fragmentShader:jt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new re}},vertexShader:jt.backgroundCube_vert,fragmentShader:jt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:jt.cube_vert,fragmentShader:jt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:jt.equirect_vert,fragmentShader:jt.equirect_frag},distance:{uniforms:Kn([Lt.common,Lt.displacementmap,{referencePosition:{value:new L},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:jt.distance_vert,fragmentShader:jt.distance_frag},shadow:{uniforms:Kn([Lt.lights,Lt.fog,{color:{value:new ot(0)},opacity:{value:1}}]),vertexShader:jt.shadow_vert,fragmentShader:jt.shadow_frag}};dr.physical={uniforms:Kn([dr.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new re},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new re},clearcoatNormalScale:{value:new et(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new re},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new re},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new re},sheen:{value:0},sheenColor:{value:new ot(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new re},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new re},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new re},transmissionSamplerSize:{value:new et},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new re},attenuationDistance:{value:0},attenuationColor:{value:new ot(0)},specularColor:{value:new ot(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new re},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new re},anisotropyVector:{value:new et},anisotropyMap:{value:null},anisotropyMapTransform:{value:new re}}]),vertexShader:jt.meshphysical_vert,fragmentShader:jt.meshphysical_frag};var Id={r:0,b:0,g:0},tw=new Gt,__=new re;__.set(-1,0,0,0,1,0,0,0,1);function ew(i,t,e,n,r,s){let o=new ot(0),a=r===!0?0:1,l,c,h=null,u=0,f=null;function d(w){let M=w.isScene===!0?w.background:null;if(M&&M.isTexture){let _=w.backgroundBlurriness>0;M=t.get(M,_)}return M}function p(w){let M=!1,_=d(w);_===null?g(o,a):_&&_.isColor&&(g(_,1),M=!0);let x=i.xr.getEnvironmentBlendMode();x==="additive"?e.buffers.color.setClear(0,0,0,1,s):x==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,s),(i.autoClear||M)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function v(w,M){let _=d(M);_&&(_.isCubeTexture||_.mapping===_o)?(c===void 0&&(c=new It(new Xe(1,1,1),new Ae({name:"BackgroundCubeMaterial",uniforms:So(dr.backgroundCube.uniforms),vertexShader:dr.backgroundCube.vertexShader,fragmentShader:dr.backgroundCube.fragmentShader,side:Tn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(x,b,S){this.matrixWorld.copyPosition(S.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=_,c.material.uniforms.backgroundBlurriness.value=M.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=M.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(tw.makeRotationFromEuler(M.backgroundRotation)).transpose(),_.isCubeTexture&&_.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(__),c.material.toneMapped=me.getTransfer(_.colorSpace)!==Te,(h!==_||u!==_.version||f!==i.toneMapping)&&(c.material.needsUpdate=!0,h=_,u=_.version,f=i.toneMapping),c.layers.enableAll(),w.unshift(c,c.geometry,c.material,0,0,null)):_&&_.isTexture&&(l===void 0&&(l=new It(new Li(2,2),new Ae({name:"BackgroundMaterial",uniforms:So(dr.background.uniforms),vertexShader:dr.background.vertexShader,fragmentShader:dr.background.fragmentShader,side:Kr,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=_,l.material.uniforms.backgroundIntensity.value=M.backgroundIntensity,l.material.toneMapped=me.getTransfer(_.colorSpace)!==Te,_.matrixAutoUpdate===!0&&_.updateMatrix(),l.material.uniforms.uvTransform.value.copy(_.matrix),(h!==_||u!==_.version||f!==i.toneMapping)&&(l.material.needsUpdate=!0,h=_,u=_.version,f=i.toneMapping),l.layers.enableAll(),w.unshift(l,l.geometry,l.material,0,0,null))}function g(w,M){w.getRGB(Id,Qm(i)),e.buffers.color.setClear(Id.r,Id.g,Id.b,M,s)}function m(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return o},setClearColor:function(w,M=1){o.set(w),a=M,g(o,a)},getClearAlpha:function(){return a},setClearAlpha:function(w){a=w,g(o,a)},render:p,addToRenderList:v,dispose:m}}function nw(i,t){let e=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},r=f(null),s=r,o=!1;function a(P,N,U,D,O){let q=!1,W=u(P,D,U,N);s!==W&&(s=W,c(s.object)),q=d(P,D,U,O),q&&p(P,D,U,O),O!==null&&t.update(O,i.ELEMENT_ARRAY_BUFFER),(q||o)&&(o=!1,_(P,N,U,D),O!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,t.get(O).buffer))}function l(){return i.createVertexArray()}function c(P){return i.bindVertexArray(P)}function h(P){return i.deleteVertexArray(P)}function u(P,N,U,D){let O=D.wireframe===!0,q=n[N.id];q===void 0&&(q={},n[N.id]=q);let W=P.isInstancedMesh===!0?P.id:0,tt=q[W];tt===void 0&&(tt={},q[W]=tt);let Z=tt[U.id];Z===void 0&&(Z={},tt[U.id]=Z);let at=Z[O];return at===void 0&&(at=f(l()),Z[O]=at),at}function f(P){let N=[],U=[],D=[];for(let O=0;O<e;O++)N[O]=0,U[O]=0,D[O]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:N,enabledAttributes:U,attributeDivisors:D,object:P,attributes:{},index:null}}function d(P,N,U,D){let O=s.attributes,q=N.attributes,W=0,tt=U.getAttributes();for(let Z in tt)if(tt[Z].location>=0){let lt=O[Z],Bt=q[Z];if(Bt===void 0&&(Z==="instanceMatrix"&&P.instanceMatrix&&(Bt=P.instanceMatrix),Z==="instanceColor"&&P.instanceColor&&(Bt=P.instanceColor)),lt===void 0||lt.attribute!==Bt||Bt&&lt.data!==Bt.data)return!0;W++}return s.attributesNum!==W||s.index!==D}function p(P,N,U,D){let O={},q=N.attributes,W=0,tt=U.getAttributes();for(let Z in tt)if(tt[Z].location>=0){let lt=q[Z];lt===void 0&&(Z==="instanceMatrix"&&P.instanceMatrix&&(lt=P.instanceMatrix),Z==="instanceColor"&&P.instanceColor&&(lt=P.instanceColor));let Bt={};Bt.attribute=lt,lt&&lt.data&&(Bt.data=lt.data),O[Z]=Bt,W++}s.attributes=O,s.attributesNum=W,s.index=D}function v(){let P=s.newAttributes;for(let N=0,U=P.length;N<U;N++)P[N]=0}function g(P){m(P,0)}function m(P,N){let U=s.newAttributes,D=s.enabledAttributes,O=s.attributeDivisors;U[P]=1,D[P]===0&&(i.enableVertexAttribArray(P),D[P]=1),O[P]!==N&&(i.vertexAttribDivisor(P,N),O[P]=N)}function w(){let P=s.newAttributes,N=s.enabledAttributes;for(let U=0,D=N.length;U<D;U++)N[U]!==P[U]&&(i.disableVertexAttribArray(U),N[U]=0)}function M(P,N,U,D,O,q,W){W===!0?i.vertexAttribIPointer(P,N,U,O,q):i.vertexAttribPointer(P,N,U,D,O,q)}function _(P,N,U,D){v();let O=D.attributes,q=U.getAttributes(),W=N.defaultAttributeValues;for(let tt in q){let Z=q[tt];if(Z.location>=0){let at=O[tt];if(at===void 0&&(tt==="instanceMatrix"&&P.instanceMatrix&&(at=P.instanceMatrix),tt==="instanceColor"&&P.instanceColor&&(at=P.instanceColor)),at!==void 0){let lt=at.normalized,Bt=at.itemSize,Ct=t.get(at);if(Ct===void 0)continue;let ae=Ct.buffer,ie=Ct.type,ee=Ct.bytesPerElement,it=ie===i.INT||ie===i.UNSIGNED_INT||at.gpuType===Zc;if(at.isInterleavedBufferAttribute){let ft=at.data,wt=ft.stride,te=at.offset;if(ft.isInstancedInterleavedBuffer){for(let xt=0;xt<Z.locationSize;xt++)m(Z.location+xt,ft.meshPerAttribute);P.isInstancedMesh!==!0&&D._maxInstanceCount===void 0&&(D._maxInstanceCount=ft.meshPerAttribute*ft.count)}else for(let xt=0;xt<Z.locationSize;xt++)g(Z.location+xt);i.bindBuffer(i.ARRAY_BUFFER,ae);for(let xt=0;xt<Z.locationSize;xt++)M(Z.location+xt,Bt/Z.locationSize,ie,lt,wt*ee,(te+Bt/Z.locationSize*xt)*ee,it)}else{if(at.isInstancedBufferAttribute){for(let ft=0;ft<Z.locationSize;ft++)m(Z.location+ft,at.meshPerAttribute);P.isInstancedMesh!==!0&&D._maxInstanceCount===void 0&&(D._maxInstanceCount=at.meshPerAttribute*at.count)}else for(let ft=0;ft<Z.locationSize;ft++)g(Z.location+ft);i.bindBuffer(i.ARRAY_BUFFER,ae);for(let ft=0;ft<Z.locationSize;ft++)M(Z.location+ft,Bt/Z.locationSize,ie,lt,Bt*ee,Bt/Z.locationSize*ft*ee,it)}}else if(W!==void 0){let lt=W[tt];if(lt!==void 0)switch(lt.length){case 2:i.vertexAttrib2fv(Z.location,lt);break;case 3:i.vertexAttrib3fv(Z.location,lt);break;case 4:i.vertexAttrib4fv(Z.location,lt);break;default:i.vertexAttrib1fv(Z.location,lt)}}}}w()}function x(){T();for(let P in n){let N=n[P];for(let U in N){let D=N[U];for(let O in D){let q=D[O];for(let W in q)h(q[W].object),delete q[W];delete D[O]}}delete n[P]}}function b(P){if(n[P.id]===void 0)return;let N=n[P.id];for(let U in N){let D=N[U];for(let O in D){let q=D[O];for(let W in q)h(q[W].object),delete q[W];delete D[O]}}delete n[P.id]}function S(P){for(let N in n){let U=n[N];for(let D in U){let O=U[D];if(O[P.id]===void 0)continue;let q=O[P.id];for(let W in q)h(q[W].object),delete q[W];delete O[P.id]}}}function y(P){for(let N in n){let U=n[N],D=P.isInstancedMesh===!0?P.id:0,O=U[D];if(O!==void 0){for(let q in O){let W=O[q];for(let tt in W)h(W[tt].object),delete W[tt];delete O[q]}delete U[D],Object.keys(U).length===0&&delete n[N]}}}function T(){A(),o=!0,s!==r&&(s=r,c(s.object))}function A(){r.geometry=null,r.program=null,r.wireframe=!1}return{setup:a,reset:T,resetDefaultState:A,dispose:x,releaseStatesOfGeometry:b,releaseStatesOfObject:y,releaseStatesOfProgram:S,initAttributes:v,enableAttribute:g,disableUnusedAttributes:w}}function iw(i,t,e){let n;function r(l){n=l}function s(l,c){i.drawArrays(n,l,c),e.update(c,n,1)}function o(l,c,h){h!==0&&(i.drawArraysInstanced(n,l,c,h),e.update(c,n,h))}function a(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let f=0;for(let d=0;d<h;d++)f+=c[d];e.update(f,n,1)}this.setMode=r,this.render=s,this.renderInstances=o,this.renderMultiDraw=a}function rw(i,t,e,n){let r;function s(){if(r!==void 0)return r;if(t.has("EXT_texture_filter_anisotropic")===!0){let S=t.get("EXT_texture_filter_anisotropic");r=i.getParameter(S.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else r=0;return r}function o(S){return!(S!==Mn&&n.convert(S)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(S){let y=S===ln&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(S!==An&&S!==yn&&!y&&n.convert(S)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(S){if(S==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";S="mediump"}return S==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(Rt("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=e.logarithmicDepthBuffer===!0,f=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control");e.reversedDepthBuffer===!0&&f===!1&&Rt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.");let d=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),p=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),v=i.getParameter(i.MAX_TEXTURE_SIZE),g=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),m=i.getParameter(i.MAX_VERTEX_ATTRIBS),w=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),M=i.getParameter(i.MAX_VARYING_VECTORS),_=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),x=i.getParameter(i.MAX_SAMPLES),b=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:s,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:u,reversedDepthBuffer:f,maxTextures:d,maxVertexTextures:p,maxTextureSize:v,maxCubemapSize:g,maxAttributes:m,maxVertexUniforms:w,maxVaryings:M,maxFragmentUniforms:_,maxSamples:x,samples:b}}function sw(i){let t=this,e=null,n=0,r=!1,s=!1,o=new ki,a=new re,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,f){let d=u.length!==0||f||n!==0||r;return r=f,n=u.length,d},this.beginShadows=function(){s=!0,h(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(u,f){e=h(u,f,0)},this.setState=function(u,f,d){let p=u.clippingPlanes,v=u.clipIntersection,g=u.clipShadows,m=i.get(u);if(!r||p===null||p.length===0||s&&!g)s?h(null):c();else{let w=s?0:n,M=w*4,_=m.clippingState||null;l.value=_,_=h(p,f,M,d);for(let x=0;x!==M;++x)_[x]=e[x];m.clippingState=_,this.numIntersection=v?this.numPlanes:0,this.numPlanes+=w}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=n>0),t.numPlanes=n,t.numIntersection=0}function h(u,f,d,p){let v=u!==null?u.length:0,g=null;if(v!==0){if(g=l.value,p!==!0||g===null){let m=d+v*4,w=f.matrixWorldInverse;a.getNormalMatrix(w),(g===null||g.length<m)&&(g=new Float32Array(m));for(let M=0,_=d;M!==v;++M,_+=4)o.copy(u[M]).applyMatrix4(w,a),o.normal.toArray(g,_),g[_+3]=o.constant}l.value=g,l.needsUpdate=!0}return t.numPlanes=v,t.numIntersection=0,g}}var il=4,ow=6,aw=20,lw=256,Fh=new Wi,Jv=new ot,l0=null,c0=0,h0=0,u0=!1,cw=new L,wo=new L,Eo=class{constructor(t){this._renderer=t,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._sizeLods=[],this._lodMeshes=[],this._backgroundBox=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null}fromScene(t,e=0,n=.1,r=100,s={}){let{size:o=256,position:a=cw}=s;l0=this._renderer.getRenderTarget(),c0=this._renderer.getActiveCubeFace(),h0=this._renderer.getActiveMipmapLevel(),u0=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(o);let l=this._allocateTargets();return l.depthBuffer=!0,this._sceneToCubeUV(t,n,r,l,a),e>0&&this._blur(l,0,0,e),this._applyPMREM(l),this._cleanup(l),l}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=t_(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Qv(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._backgroundBox!==null&&(this._backgroundBox.geometry.dispose(),this._backgroundBox.material.dispose())}_setSize(t){this._lodMax=Math.floor(Math.log2(t)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let t=0;t<this._lodMeshes.length;t++)this._lodMeshes[t].geometry.dispose()}_cleanup(t){this._renderer.setRenderTarget(l0,c0,h0),this._renderer.xr.enabled=u0,t.scissorTest=!1,nl(t,0,0,t.width,t.height)}_fromTexture(t,e){t.mapping===fr||t.mapping===Jr?this._setSize(t.image.length===0?16:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4),l0=this._renderer.getRenderTarget(),c0=this._renderer.getActiveCubeFace(),h0=this._renderer.getActiveMipmapLevel(),u0=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let n=e||this._allocateTargets();return this._textureToCubeUV(t,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let t=3*Math.max(this._cubeSize,112),e=4*this._cubeSize,n={magFilter:be,minFilter:be,generateMipmaps:!1,type:ln,format:Mn,colorSpace:Gr,depthBuffer:!1},r=jv(t,e,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==t||this._pingPongRenderTarget.height!==e){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=jv(t,e,n);let{_lodMax:s}=this;({lodMeshes:this._lodMeshes,sizeLods:this._sizeLods}=hw(s)),this._blurMaterial=fw(s,t,e),this._ggxMaterial=uw(s,t,e)}return r}_compileMaterial(t){let e=new It(new Pt,t);this._renderer.compile(e,Fh)}_sceneToCubeUV(t,e,n,r,s){let l=new on(90,1,e,n),c=[1,-1,1,1,1,1],h=[1,1,1,-1,-1,-1],u=this._renderer,f=u.autoClear,d=u.toneMapping;u.getClearColor(Jv),u.toneMapping=Xi,u.autoClear=!1,u.state.buffers.depth.getReversed()&&(u.setRenderTarget(r),u.clearDepth(),u.setRenderTarget(null)),this._backgroundBox===null&&(this._backgroundBox=new It(new Xe,new Pn({name:"PMREM.Background",side:Tn,depthWrite:!1,depthTest:!1})));let v=this._backgroundBox,g=v.material,m=!1,w=t.background;w?w.isColor&&(g.color.copy(w),t.background=null,m=!0):(g.color.copy(Jv),m=!0);for(let M=0;M<6;M++){let _=M%3;_===0?(l.up.set(0,c[M],0),l.position.set(s.x,s.y,s.z),l.lookAt(s.x+h[M],s.y,s.z)):_===1?(l.up.set(0,0,c[M]),l.position.set(s.x,s.y,s.z),l.lookAt(s.x,s.y+h[M],s.z)):(l.up.set(0,c[M],0),l.position.set(s.x,s.y,s.z),l.lookAt(s.x,s.y,s.z+h[M]));let x=this._cubeSize;nl(r,_*x,M>2?x:0,x,x),u.setRenderTarget(r),m&&u.render(v,l),u.render(t,l)}u.toneMapping=d,u.autoClear=f,t.background=w}_textureToCubeUV(t,e){let n=this._renderer,r=t.mapping===fr||t.mapping===Jr;r?(this._cubemapMaterial===null&&(this._cubemapMaterial=t_()),this._cubemapMaterial.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Qv());let s=r?this._cubemapMaterial:this._equirectMaterial,o=this._lodMeshes[0];o.material=s;let a=s.uniforms;a.envMap.value=t;let l=this._cubeSize;nl(e,0,0,3*l,2*l),n.setRenderTarget(e),n.render(o,Fh)}_applyPMREM(t){let e=this._renderer,n=e.autoClear;e.autoClear=!1;let r=this._lodMeshes.length;for(let s=1;s<r;s++)this._applyGGXFilter(t,s-1,s);e.autoClear=n}_applyGGXFilter(t,e,n){let r=this._renderer,s=this._pingPongRenderTarget,o=this._ggxMaterial,a=this._lodMeshes[n];a.material=o;let l=o.uniforms,c=n/(this._lodMeshes.length-1),h=e/(this._lodMeshes.length-1),u=Math.sqrt(c*c-h*h),f=c*1.25,d=u*f,{_lodMax:p}=this,v=this._sizeLods[n],g=3*v*(n>p-il?n-p+il:0),m=4*(this._cubeSize-v);l.envMap.value=t.texture,l.roughness.value=d,l.mipInt.value=p-e,nl(s,g,m,3*v,2*v),r.setRenderTarget(s),r.render(a,Fh),l.envMap.value=s.texture,l.roughness.value=0,l.mipInt.value=p-n,nl(t,g,m,3*v,2*v),r.setRenderTarget(t),r.render(a,Fh)}_blur(t,e,n,r){let s=this._pingPongRenderTarget,o=Math.min(r,Math.PI)/Math.SQRT2;this._blurPass(t,s,e,n,o),this._blurPass(s,t,n,n,o)}_blurPass(t,e,n,r,s){let o=this._renderer,a=this._blurMaterial,l=this._lodMeshes[r];l.material=a;let c=a.uniforms;c.envMap.value=t.texture,c.sigma.value=s,c.mipInt.value=this._lodMax-n;let h=this._sizeLods[r],u=3*h*(r>this._lodMax-il?r-this._lodMax+il:0),f=4*(this._cubeSize-h);nl(e,u,f,3*h,2*h),o.setRenderTarget(e),o.render(l,Fh)}};function hw(i){let t=[],e=[],n=i,r=i-il+1+ow;for(let s=0;s<r;s++){let o=Math.pow(2,n);t.push(o);let a=1/(o-2),l=-a,c=1+a,h=[l,l,c,l,c,c,l,l,c,c,l,c],u=6,f=6,d=3,p=new Float32Array(d*f*u),v=new Float32Array(d*f*u);for(let m=0;m<u;m++){let w=m%3*2/3-1,M=m>2?0:-1,_=[w,M,0,w+2/3,M,0,w+2/3,M+1,0,w,M,0,w+2/3,M+1,0,w,M+1,0];p.set(_,d*f*m);for(let x=0;x<f;x++){let b=h[x*2]*2-1,S=h[x*2+1]*2-1;m===0?wo.set(1,S,b):m===1?wo.set(-b,1,-S):m===2?wo.set(-b,S,1):m===3?wo.set(-1,S,-b):m===4?wo.set(-b,-1,S):wo.set(b,S,-1),wo.toArray(v,(m*f+x)*d)}}let g=new Pt;g.setAttribute("position",new le(p,d)),g.setAttribute("outputDirection",new le(v,d)),e.push(new It(g,null)),n>il&&n--}return{lodMeshes:e,sizeLods:t}}function jv(i,t,e){let n=new ze(i,t,e);return n.texture.mapping=_o,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function nl(i,t,e,n,r){i.viewport.set(t,e,n,r),i.scissor.set(t,e,n,r)}function uw(i,t,e){return new Ae({name:"PMREMGGXConvolution",defines:{GGX_SAMPLES:lw,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/e,CUBEUV_MAX_MIP:`${i}.0`},uniforms:{envMap:{value:null},roughness:{value:0},mipInt:{value:0}},vertexShader:Pd(),fragmentShader:`

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float roughness;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359

			// Van der Corput radical inverse
			float radicalInverse_VdC(uint bits) {
				bits = (bits << 16u) | (bits >> 16u);
				bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
				bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
				bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
				bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
				return float(bits) * 2.3283064365386963e-10; // / 0x100000000
			}

			// Hammersley sequence
			vec2 hammersley(uint i, uint N) {
				return vec2(float(i) / float(N), radicalInverse_VdC(i));
			}

			// GGX VNDF importance sampling (Eric Heitz 2018)
			// "Sampling the GGX Distribution of Visible Normals"
			// https://jcgt.org/published/0007/04/01/
			vec3 importanceSampleGGX_VNDF(vec2 Xi, vec3 V, float roughness) {
				float alpha = roughness * roughness;

				// Section 4.1: Orthonormal basis
				vec3 T1 = vec3(1.0, 0.0, 0.0);
				vec3 T2 = cross(V, T1);

				// Section 4.2: Parameterization of projected area
				float r = sqrt(Xi.x);
				float phi = 2.0 * PI * Xi.y;
				float t1 = r * cos(phi);
				float t2 = r * sin(phi);
				float s = 0.5 * (1.0 + V.z);
				t2 = (1.0 - s) * sqrt(1.0 - t1 * t1) + s * t2;

				// Section 4.3: Reprojection onto hemisphere
				vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * V;

				// Section 3.4: Transform back to ellipsoid configuration
				return normalize(vec3(alpha * Nh.x, alpha * Nh.y, max(0.0, Nh.z)));
			}

			void main() {
				vec3 N = normalize(vOutputDirection);
				vec3 V = N; // Assume view direction equals normal for pre-filtering

				vec3 prefilteredColor = vec3(0.0);
				float totalWeight = 0.0;

				// For very low roughness, just sample the environment directly
				if (roughness < 0.001) {
					gl_FragColor = vec4(bilinearCubeUV(envMap, N, mipInt), 1.0);
					return;
				}

				// Tangent space basis for VNDF sampling
				vec3 up = abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
				vec3 tangent = normalize(cross(up, N));
				vec3 bitangent = cross(N, tangent);

				for(uint i = 0u; i < uint(GGX_SAMPLES); i++) {
					vec2 Xi = hammersley(i, uint(GGX_SAMPLES));

					// For PMREM, V = N, so in tangent space V is always (0, 0, 1)
					vec3 H_tangent = importanceSampleGGX_VNDF(Xi, vec3(0.0, 0.0, 1.0), roughness);

					// Transform H back to world space
					vec3 H = normalize(tangent * H_tangent.x + bitangent * H_tangent.y + N * H_tangent.z);
					vec3 L = normalize(2.0 * dot(V, H) * H - V);

					float NdotL = max(dot(N, L), 0.0);

					if(NdotL > 0.0) {
						// Sample environment at fixed mip level
						// VNDF importance sampling handles the distribution filtering
						vec3 sampleColor = bilinearCubeUV(envMap, L, mipInt);

						// Weight by NdotL for the split-sum approximation
						// VNDF PDF naturally accounts for the visible microfacet distribution
						prefilteredColor += sampleColor * NdotL;
						totalWeight += NdotL;
					}
				}

				if (totalWeight > 0.0) {
					prefilteredColor = prefilteredColor / totalWeight;
				}

				gl_FragColor = vec4(prefilteredColor, 1.0);
			}
		`,blending:Pi,depthTest:!1,depthWrite:!1})}function fw(i,t,e){return new Ae({name:"SphericalGaussianBlur",defines:{SAMPLES:aw,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/e,CUBEUV_MAX_MIP:`${i}.0`},uniforms:{envMap:{value:null},sigma:{value:0},mipInt:{value:0}},vertexShader:Pd(),fragmentShader:`

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float sigma;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359
			#define GOLDEN_ANGLE 2.39996322973

			void main() {

				if ( sigma == 0.0 ) {

					gl_FragColor = vec4( bilinearCubeUV( envMap, vOutputDirection, mipInt ), 1.0 );
					return;

				}

				vec3 outputDirection = normalize( vOutputDirection );

				vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, outputDirection ) );
				vec3 bitangent = cross( outputDirection, tangent );

				// Truncate the kernel at three standard deviations or at the antipode.
				float thetaMax = min( 3.0 * sigma, PI );
				float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

				vec3 accumColor = vec3( 0.0 );
				float accumWeight = 0.0;

				for ( int i = 0; i < SAMPLES; i ++ ) {

					// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
					float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
					float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
					float phi = float( i ) * GOLDEN_ANGLE;

					vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
					vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

					// Correct the planar sample density to solid angle.
					float weight = sin( theta ) / theta;

					accumColor += weight * bilinearCubeUV( envMap, sampleDirection, mipInt );
					accumWeight += weight;

				}

				gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

			}
		`,blending:Pi,depthTest:!1,depthWrite:!1})}function Qv(){return new Ae({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:Pd(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:Pi,depthTest:!1,depthWrite:!1})}function t_(){return new Ae({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Pd(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Pi,depthTest:!1,depthWrite:!1})}function Pd(){return`

		precision mediump float;
		precision mediump int;

		attribute vec3 outputDirection;

		varying vec3 vOutputDirection;

		void main() {

			vOutputDirection = outputDirection;
			gl_Position = vec4( position, 1.0 );

		}
	`}var Oh=class extends ze{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let n={width:t,height:t,depth:1},r=[n,n,n,n,n,n];this.texture=new xs(r),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new Xe(5,5,5),s=new Ae({name:"CubemapFromEquirect",uniforms:So(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:Tn,blending:Pi});s.uniforms.tEquirect.value=e;let o=new It(r,s),a=e.minFilter;return e.minFilter===Nn&&(e.minFilter=be),new Gc(1,10,this).update(t,o),e.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(t,e=!0,n=!0,r=!0){let s=t.getRenderTarget();for(let o=0;o<6;o++)t.setRenderTarget(this,o),t.clear(e,n,r);t.setRenderTarget(s)}};function dw(i){let t=new WeakMap,e=new WeakMap,n=null;function r(f,d=!1){return f==null?null:d?o(f):s(f)}function s(f){if(f&&f.isTexture){let d=f.mapping;if(d===qa||d===Ya)if(t.has(f)){let p=t.get(f).texture;return a(p,f.mapping)}else{let p=f.image;if(p&&p.height>0){let v=new Oh(p.height);return v.fromEquirectangularTexture(i,f),t.set(f,v),f.addEventListener("dispose",c),a(v.texture,f.mapping)}else return null}}return f}function o(f){if(f&&f.isTexture){let d=f.mapping,p=d===qa||d===Ya,v=d===fr||d===Jr;if(p||v){let g=e.get(f),m=g!==void 0?g.texture.pmremVersion:0;if(f.isRenderTargetTexture&&f.pmremVersion!==m)return n===null&&(n=new Eo(i)),g=p?n.fromEquirectangular(f,g):n.fromCubemap(f,g),g.texture.pmremVersion=f.pmremVersion,e.set(f,g),g.texture;if(g!==void 0)return g.texture;{let w=f.image;return p&&w&&w.height>0||v&&w&&l(w)?(n===null&&(n=new Eo(i)),g=p?n.fromEquirectangular(f):n.fromCubemap(f),g.texture.pmremVersion=f.pmremVersion,e.set(f,g),f.addEventListener("dispose",h),g.texture):null}}}return f}function a(f,d){return d===qa?f.mapping=fr:d===Ya&&(f.mapping=Jr),f}function l(f){let d=0,p=6;for(let v=0;v<p;v++)f[v]!==void 0&&d++;return d===p}function c(f){let d=f.target;d.removeEventListener("dispose",c);let p=t.get(d);p!==void 0&&(t.delete(d),p.dispose())}function h(f){let d=f.target;d.removeEventListener("dispose",h);let p=e.get(d);p!==void 0&&(e.delete(d),p.dispose())}function u(){t=new WeakMap,e=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:r,dispose:u}}function pw(i){let t={};function e(n){if(t[n]!==void 0)return t[n];let r=i.getExtension(n);return t[n]=r,r}return{has:function(n){return e(n)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(n){let r=e(n);return r===null&&br("WebGLRenderer: "+n+" extension not supported."),r}}}function mw(i,t,e,n){let r={},s=new WeakMap;function o(u){let f=u.target;f.index!==null&&t.remove(f.index);for(let p in f.attributes)t.remove(f.attributes[p]);f.removeEventListener("dispose",o),delete r[f.id];let d=s.get(f);d&&(t.remove(d),s.delete(f)),n.releaseStatesOfGeometry(f),f.isInstancedBufferGeometry===!0&&delete f._maxInstanceCount,e.memory.geometries--}function a(u,f){return r[f.id]===!0||(f.addEventListener("dispose",o),r[f.id]=!0,e.memory.geometries++),f}function l(u){let f=u.attributes;for(let d in f)t.update(f[d],i.ARRAY_BUFFER)}function c(u){let f=[],d=u.index,p=u.attributes.position,v=0;if(p===void 0)return;if(d!==null){let w=d.array;v=d.version;for(let M=0,_=w.length;M<_;M+=3){let x=w[M+0],b=w[M+1],S=w[M+2];f.push(x,b,b,S,S,x)}}else{let w=p.array;v=p.version;for(let M=0,_=w.length/3-1;M<_;M+=3){let x=M+0,b=M+1,S=M+2;f.push(x,b,b,S,S,x)}}let g=new(p.count>=65535?va:xa)(f,1);g.version=v;let m=s.get(u);m&&t.remove(m),s.set(u,g)}function h(u){let f=s.get(u);if(f){let d=u.index;d!==null&&f.version<d.version&&c(u)}else c(u);return s.get(u)}return{get:a,update:l,getWireframeAttribute:h}}function gw(i,t,e){let n;function r(u){n=u}let s,o;function a(u){s=u.type,o=u.bytesPerElement}function l(u,f){i.drawElements(n,f,s,u*o),e.update(f,n,1)}function c(u,f,d){d!==0&&(i.drawElementsInstanced(n,f,s,u*o,d),e.update(f,n,d))}function h(u,f,d){if(d===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,f,0,s,u,0,d);let v=0;for(let g=0;g<d;g++)v+=f[g];e.update(v,n,1)}this.setMode=r,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function xw(i){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function n(s,o,a){switch(e.calls++,o){case i.TRIANGLES:e.triangles+=a*(s/3);break;case i.LINES:e.lines+=a*(s/2);break;case i.LINE_STRIP:e.lines+=a*(s-1);break;case i.LINE_LOOP:e.lines+=a*s;break;case i.POINTS:e.points+=a*s;break;default:Kt("WebGLInfo: Unknown draw mode:",o);break}}function r(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:r,update:n}}function vw(i,t,e){let n=new WeakMap,r=new ye;function s(o,a,l){let c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,u=h!==void 0?h.length:0,f=n.get(a);if(f===void 0||f.count!==u){let T=function(){S.dispose(),n.delete(a),a.removeEventListener("dispose",T)};f!==void 0&&f.texture.dispose();let d=a.morphAttributes.position!==void 0,p=a.morphAttributes.normal!==void 0,v=a.morphAttributes.color!==void 0,g=a.morphAttributes.position||[],m=a.morphAttributes.normal||[],w=a.morphAttributes.color||[],M=0;d===!0&&(M=1),p===!0&&(M=2),v===!0&&(M=3);let _=a.attributes.position.count*M,x=1;_>t.maxTextureSize&&(x=Math.ceil(_/t.maxTextureSize),_=t.maxTextureSize);let b=new Float32Array(_*x*4*u),S=new Vr(b,_,x,u);S.type=yn,S.needsUpdate=!0;let y=M*4;for(let A=0;A<u;A++){let P=g[A],N=m[A],U=w[A],D=_*x*4*A;for(let O=0;O<P.count;O++){let q=O*y;d===!0&&(r.fromBufferAttribute(P,O),b[D+q+0]=r.x,b[D+q+1]=r.y,b[D+q+2]=r.z,b[D+q+3]=0),p===!0&&(r.fromBufferAttribute(N,O),b[D+q+4]=r.x,b[D+q+5]=r.y,b[D+q+6]=r.z,b[D+q+7]=0),v===!0&&(r.fromBufferAttribute(U,O),b[D+q+8]=r.x,b[D+q+9]=r.y,b[D+q+10]=r.z,b[D+q+11]=U.itemSize===4?r.w:1)}}f={count:u,texture:S,size:new et(_,x)},n.set(a,f),a.addEventListener("dispose",T)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",o.morphTexture,e);else{let d=0;for(let v=0;v<c.length;v++)d+=c[v];let p=a.morphTargetsRelative?1:1-d;l.getUniforms().setValue(i,"morphTargetBaseInfluence",p),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",f.texture,e),l.getUniforms().setValue(i,"morphTargetsTextureSize",f.size)}return{update:s}}function _w(i,t,e,n,r){let s=new WeakMap;function o(c){let h=r.render.frame,u=c.geometry,f=t.get(c,u);if(s.get(f)!==h&&(t.update(f),s.set(f,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),s.get(c)!==h&&(e.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,i.ARRAY_BUFFER),s.set(c,h))),c.isSkinnedMesh){let d=c.skeleton;s.get(d)!==h&&(d.update(),s.set(d,h))}return f}function a(){s=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:o,dispose:a}}var yw={[ka]:"LINEAR_TONE_MAPPING",[Ha]:"REINHARD_TONE_MAPPING",[Ga]:"CINEON_TONE_MAPPING",[Ts]:"ACES_FILMIC_TONE_MAPPING",[Wa]:"AGX_TONE_MAPPING",[Xa]:"NEUTRAL_TONE_MAPPING",[Va]:"CUSTOM_TONE_MAPPING"};function Mw(i,t,e,n,r,s){let o=new ze(t,e,{type:i,depthBuffer:r,stencilBuffer:s,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),a=null,l=null,c=new Pt;c.setAttribute("position",new ct([-1,3,0,-1,-1,0,3,-1,0],3)),c.setAttribute("uv",new ct([0,2,0,0,2,0],2));let h=new Ms({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),u=new It(c,h),f=new Wi(-1,1,1,-1,0,1),d=null,p=null,v=!1,g,m=null,w=[],M=!1;this.setSize=function(_,x){o.setSize(_,x),a!==null&&a.setSize(_,x),l!==null&&l.setSize(_,x);for(let b=0;b<w.length;b++){let S=w[b];S.setSize&&S.setSize(_,x)}},this.setEffects=function(_){w=_,M=w.length>0&&w[0].isRenderPass===!0;let x=o.width,b=o.height;w.length>0&&a===null&&(a=new ze(x,b,{type:ln,depthBuffer:!1,stencilBuffer:!1}),l=new ze(x,b,{type:ln,depthBuffer:!1,stencilBuffer:!1}));for(let S=0;S<w.length;S++){let y=w[S];y.setSize&&y.setSize(x,b)}},this.begin=function(_,x){if(v||_.toneMapping===Xi&&w.length===0)return!1;if(m=x,x!==null){let b=x.width,S=x.height;(o.width!==b||o.height!==S)&&this.setSize(b,S)}return M===!1&&_.setRenderTarget(o),g=_.toneMapping,_.toneMapping=Xi,!0},this.hasRenderPass=function(){return M},this.end=function(_,x){_.toneMapping=g,v=!0;let b=o,S=a;for(let y=0;y<w.length;y++){let T=w[y];T.enabled!==!1&&(T.render(_,S,b,x),T.needsSwap!==!1&&(b=S,S=S===a?l:a))}if(d!==_.outputColorSpace||p!==_.toneMapping){d=_.outputColorSpace,p=_.toneMapping,h.defines={},me.getTransfer(d)===Te&&(h.defines.SRGB_TRANSFER="");let y=yw[p];y&&(h.defines[y]=""),h.needsUpdate=!0}h.uniforms.tDiffuse.value=b.texture,_.setRenderTarget(m),_.render(u,f),m=null,v=!1},this.isCompositing=function(){return v},this.dispose=function(){o.dispose(),a!==null&&a.dispose(),l!==null&&l.dispose(),c.dispose(),h.dispose()}}var y_=new an,p0=new cr(1,1),M_=new Vr,b_=new js,S_=new xs,e_=[],n_=[],i_=new Float32Array(16),r_=new Float32Array(9),s_=new Float32Array(4);function sl(i,t,e){let n=i[0];if(n<=0||n>0)return i;let r=t*e,s=e_[r];if(s===void 0&&(s=new Float32Array(r),e_[r]=s),t!==0){n.toArray(s,0);for(let o=1,a=0;o!==t;++o)a+=e,i[o].toArray(s,a)}return s}function Rn(i,t){if(i.length!==t.length)return!1;for(let e=0,n=i.length;e<n;e++)if(i[e]!==t[e])return!1;return!0}function Cn(i,t){for(let e=0,n=t.length;e<n;e++)i[e]=t[e]}function Dd(i,t){let e=n_[t];e===void 0&&(e=new Int32Array(t),n_[t]=e);for(let n=0;n!==t;++n)e[n]=i.allocateTextureUnit();return e}function bw(i,t){let e=this.cache;e[0]!==t&&(i.uniform1f(this.addr,t),e[0]=t)}function Sw(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Rn(e,t))return;i.uniform2fv(this.addr,t),Cn(e,t)}}function ww(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(i.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(Rn(e,t))return;i.uniform3fv(this.addr,t),Cn(e,t)}}function Ew(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Rn(e,t))return;i.uniform4fv(this.addr,t),Cn(e,t)}}function Tw(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Rn(e,t))return;i.uniformMatrix2fv(this.addr,!1,t),Cn(e,t)}else{if(Rn(e,n))return;s_.set(n),i.uniformMatrix2fv(this.addr,!1,s_),Cn(e,n)}}function Aw(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Rn(e,t))return;i.uniformMatrix3fv(this.addr,!1,t),Cn(e,t)}else{if(Rn(e,n))return;r_.set(n),i.uniformMatrix3fv(this.addr,!1,r_),Cn(e,n)}}function Rw(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Rn(e,t))return;i.uniformMatrix4fv(this.addr,!1,t),Cn(e,t)}else{if(Rn(e,n))return;i_.set(n),i.uniformMatrix4fv(this.addr,!1,i_),Cn(e,n)}}function Cw(i,t){let e=this.cache;e[0]!==t&&(i.uniform1i(this.addr,t),e[0]=t)}function Iw(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Rn(e,t))return;i.uniform2iv(this.addr,t),Cn(e,t)}}function Lw(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Rn(e,t))return;i.uniform3iv(this.addr,t),Cn(e,t)}}function Pw(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Rn(e,t))return;i.uniform4iv(this.addr,t),Cn(e,t)}}function Dw(i,t){let e=this.cache;e[0]!==t&&(i.uniform1ui(this.addr,t),e[0]=t)}function Nw(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Rn(e,t))return;i.uniform2uiv(this.addr,t),Cn(e,t)}}function Fw(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Rn(e,t))return;i.uniform3uiv(this.addr,t),Cn(e,t)}}function Uw(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Rn(e,t))return;i.uniform4uiv(this.addr,t),Cn(e,t)}}function Bw(i,t,e){let n=this.cache,r=e.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r);let s;this.type===i.SAMPLER_2D_SHADOW?(p0.compareFunction=e.isReversedDepthBuffer()?Dh:Ph,s=p0):s=y_,e.setTexture2D(t||s,r)}function Ow(i,t,e){let n=this.cache,r=e.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),e.setTexture3D(t||b_,r)}function zw(i,t,e){let n=this.cache,r=e.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),e.setTextureCube(t||S_,r)}function kw(i,t,e){let n=this.cache,r=e.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),e.setTexture2DArray(t||M_,r)}function Hw(i){switch(i){case 5126:return bw;case 35664:return Sw;case 35665:return ww;case 35666:return Ew;case 35674:return Tw;case 35675:return Aw;case 35676:return Rw;case 5124:case 35670:return Cw;case 35667:case 35671:return Iw;case 35668:case 35672:return Lw;case 35669:case 35673:return Pw;case 5125:return Dw;case 36294:return Nw;case 36295:return Fw;case 36296:return Uw;case 35678:case 36198:case 36298:case 36306:case 35682:return Bw;case 35679:case 36299:case 36307:return Ow;case 35680:case 36300:case 36308:case 36293:return zw;case 36289:case 36303:case 36311:case 36292:return kw}}function Gw(i,t){i.uniform1fv(this.addr,t)}function Vw(i,t){let e=sl(t,this.size,2);i.uniform2fv(this.addr,e)}function Ww(i,t){let e=sl(t,this.size,3);i.uniform3fv(this.addr,e)}function Xw(i,t){let e=sl(t,this.size,4);i.uniform4fv(this.addr,e)}function qw(i,t){let e=sl(t,this.size,4);i.uniformMatrix2fv(this.addr,!1,e)}function Yw(i,t){let e=sl(t,this.size,9);i.uniformMatrix3fv(this.addr,!1,e)}function $w(i,t){let e=sl(t,this.size,16);i.uniformMatrix4fv(this.addr,!1,e)}function Zw(i,t){i.uniform1iv(this.addr,t)}function Kw(i,t){i.uniform2iv(this.addr,t)}function Jw(i,t){i.uniform3iv(this.addr,t)}function jw(i,t){i.uniform4iv(this.addr,t)}function Qw(i,t){i.uniform1uiv(this.addr,t)}function tE(i,t){i.uniform2uiv(this.addr,t)}function eE(i,t){i.uniform3uiv(this.addr,t)}function nE(i,t){i.uniform4uiv(this.addr,t)}function iE(i,t,e){let n=this.cache,r=t.length,s=Dd(e,r);Rn(n,s)||(i.uniform1iv(this.addr,s),Cn(n,s));let o;this.type===i.SAMPLER_2D_SHADOW?o=p0:o=y_;for(let a=0;a!==r;++a)e.setTexture2D(t[a]||o,s[a])}function rE(i,t,e){let n=this.cache,r=t.length,s=Dd(e,r);Rn(n,s)||(i.uniform1iv(this.addr,s),Cn(n,s));for(let o=0;o!==r;++o)e.setTexture3D(t[o]||b_,s[o])}function sE(i,t,e){let n=this.cache,r=t.length,s=Dd(e,r);Rn(n,s)||(i.uniform1iv(this.addr,s),Cn(n,s));for(let o=0;o!==r;++o)e.setTextureCube(t[o]||S_,s[o])}function oE(i,t,e){let n=this.cache,r=t.length,s=Dd(e,r);Rn(n,s)||(i.uniform1iv(this.addr,s),Cn(n,s));for(let o=0;o!==r;++o)e.setTexture2DArray(t[o]||M_,s[o])}function aE(i){switch(i){case 5126:return Gw;case 35664:return Vw;case 35665:return Ww;case 35666:return Xw;case 35674:return qw;case 35675:return Yw;case 35676:return $w;case 5124:case 35670:return Zw;case 35667:case 35671:return Kw;case 35668:case 35672:return Jw;case 35669:case 35673:return jw;case 5125:return Qw;case 36294:return tE;case 36295:return eE;case 36296:return nE;case 35678:case 36198:case 36298:case 36306:case 35682:return iE;case 35679:case 36299:case 36307:return rE;case 35680:case 36300:case 36308:case 36293:return sE;case 36289:case 36303:case 36311:case 36292:return oE}}var m0=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.setValue=Hw(e.type)}},g0=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=aE(e.type)}},x0=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){let r=this.seq;for(let s=0,o=r.length;s!==o;++s){let a=r[s];a.setValue(t,e[a.id],n)}}},f0=/(\w+)(\])?(\[|\.)?/g;function o_(i,t){i.seq.push(t),i.map[t.id]=t}function lE(i,t,e){let n=i.name,r=n.length;for(f0.lastIndex=0;;){let s=f0.exec(n),o=f0.lastIndex,a=s[1],l=s[2]==="]",c=s[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===r){o_(e,c===void 0?new m0(a,i,t):new g0(a,i,t));break}else{let u=e.map[a];u===void 0&&(u=new x0(a),o_(e,u)),e=u}}}var rl=class{constructor(t,e){this.seq=[],this.map={};let n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let o=0;o<n;++o){let a=t.getActiveUniform(e,o),l=t.getUniformLocation(e,a.name);lE(a,l,this)}let r=[],s=[];for(let o of this.seq)o.type===t.SAMPLER_2D_SHADOW||o.type===t.SAMPLER_CUBE_SHADOW||o.type===t.SAMPLER_2D_ARRAY_SHADOW?r.push(o):s.push(o);r.length>0&&(this.seq=r.concat(s))}setValue(t,e,n,r){let s=this.map[e];s!==void 0&&s.setValue(t,n,r)}setOptional(t,e,n){let r=e[n];r!==void 0&&this.setValue(t,n,r)}static upload(t,e,n,r){for(let s=0,o=e.length;s!==o;++s){let a=e[s],l=n[a.id];l.needsUpdate!==!1&&a.setValue(t,l.value,r)}}static seqWithValue(t,e){let n=[];for(let r=0,s=t.length;r!==s;++r){let o=t[r];o.id in e&&n.push(o)}return n}};function a_(i,t,e){let n=i.createShader(t);return i.shaderSource(n,e),i.compileShader(n),n}var cE=37297,hE=0;function uE(i,t){let e=i.split(`
`),n=[],r=Math.max(t-6,0),s=Math.min(t+6,e.length);for(let o=r;o<s;o++){let a=o+1;n.push(`${a===t?">":" "} ${a}: ${e[o]}`)}return n.join(`
`)}var l_=new re;function fE(i){me._getMatrix(l_,me.workingColorSpace,i);let t=`mat3( ${l_.elements.map(e=>e.toFixed(4))} )`;switch(me.getTransfer(i)){case ua:return[t,"LinearTransferOETF"];case Te:return[t,"sRGBTransferOETF"];default:return Rt("WebGLProgram: Unsupported color space: ",i),[t,"LinearTransferOETF"]}}function c_(i,t,e){let n=i.getShaderParameter(t,i.COMPILE_STATUS),s=(i.getShaderInfoLog(t)||"").trim();if(n&&s==="")return"";let o=/ERROR: 0:(\d+)/.exec(s);if(o){let a=parseInt(o[1]);return e.toUpperCase()+`

`+s+`

`+uE(i.getShaderSource(t),a)}else return s}function dE(i,t){let e=fE(t);return[`vec4 ${i}( vec4 value ) {`,`	return ${e[1]}( vec4( value.rgb * ${e[0]}, value.a ) );`,"}"].join(`
`)}var pE={[ka]:"Linear",[Ha]:"Reinhard",[Ga]:"Cineon",[Ts]:"ACESFilmic",[Wa]:"AgX",[Xa]:"Neutral",[Va]:"Custom"};function mE(i,t){let e=pE[t];return e===void 0?(Rt("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var Ld=new L;function gE(){me.getLuminanceCoefficients(Ld);let i=Ld.x.toFixed(4),t=Ld.y.toFixed(4),e=Ld.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function xE(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Bh).join(`
`)}function vE(i){let t=[];for(let e in i){let n=i[e];n!==!1&&t.push("#define "+e+" "+n)}return t.join(`
`)}function _E(i,t){let e={},n=i.getProgramParameter(t,i.ACTIVE_ATTRIBUTES);for(let r=0;r<n;r++){let s=i.getActiveAttrib(t,r),o=s.name,a=1;s.type===i.FLOAT_MAT2&&(a=2),s.type===i.FLOAT_MAT3&&(a=3),s.type===i.FLOAT_MAT4&&(a=4),e[o]={type:s.type,location:i.getAttribLocation(t,o),locationSize:a}}return e}function Bh(i){return i!==""}function h_(i,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows)}function u_(i,t){return i.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var yE=/^[ \t]*#include +<([\w\d./]+)>/gm;function v0(i){return i.replace(yE,bE)}var ME=new Map;function bE(i,t){let e=jt[t];if(e===void 0){let n=ME.get(t);if(n!==void 0)e=jt[n],Rt('WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',t,n);else throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">")}return v0(e)}var SE=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function f_(i){return i.replace(SE,wE)}function wE(i,t,e,n){let r="";for(let s=parseInt(t);s<parseInt(e);s++)r+=n.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return r}function d_(i){let t=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?t+=`
#define HIGH_PRECISION`:i.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var EE={[ws]:"SHADOWMAP_TYPE_PCF",[xo]:"SHADOWMAP_TYPE_VSM"};function TE(i){return EE[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var AE={[fr]:"ENVMAP_TYPE_CUBE",[Jr]:"ENVMAP_TYPE_CUBE",[_o]:"ENVMAP_TYPE_CUBE_UV"};function RE(i){return i.envMap===!1?"ENVMAP_TYPE_CUBE":AE[i.envMapMode]||"ENVMAP_TYPE_CUBE"}var CE={[Jr]:"ENVMAP_MODE_REFRACTION"};function IE(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":CE[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}var LE={[za]:"ENVMAP_BLENDING_MULTIPLY",[Pm]:"ENVMAP_BLENDING_MIX",[Dm]:"ENVMAP_BLENDING_ADD"};function PE(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":LE[i.combine]||"ENVMAP_BLENDING_NONE"}function DE(i){let t=i.envMapCubeUVHeight;if(t===null)return null;let e=Math.log2(t)-2,n=1/t;return{texelWidth:1/(3*Math.max(Math.pow(2,e),112)),texelHeight:n,maxMip:e}}function NE(i,t,e,n){let r=i.getContext(),s=e.defines,o=e.vertexShader,a=e.fragmentShader,l=TE(e),c=RE(e),h=IE(e),u=PE(e),f=DE(e),d=xE(e),p=vE(s),v=r.createProgram(),g,m,w=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(g=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p].filter(Bh).join(`
`),g.length>0&&(g+=`
`),m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p].filter(Bh).join(`
`),m.length>0&&(m+=`
`)):(g=[d_(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Bh).join(`
`),m=[d_(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+u:"",f?"#define CUBEUV_TEXEL_WIDTH "+f.texelWidth:"",f?"#define CUBEUV_TEXEL_HEIGHT "+f.texelHeight:"",f?"#define CUBEUV_MAX_MIP "+f.maxMip+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.numLightProbeGrids>0?"#define USE_LIGHT_PROBES_GRID":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==Xi?"#define TONE_MAPPING":"",e.toneMapping!==Xi?jt.tonemapping_pars_fragment:"",e.toneMapping!==Xi?mE("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",jt.colorspace_pars_fragment,dE("linearToOutputTexel",e.outputColorSpace),gE(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Bh).join(`
`)),o=v0(o),o=h_(o,e),o=u_(o,e),a=v0(a),a=h_(a,e),a=u_(a,e),o=f_(o),a=f_(a),e.isRawShaderMaterial!==!0&&(w=`#version 300 es
`,g=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+g,m=["#define varying in",e.glslVersion===Ad?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Ad?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let M=w+g+o,_=w+m+a,x=a_(r,r.VERTEX_SHADER,M),b=a_(r,r.FRAGMENT_SHADER,_);r.attachShader(v,x),r.attachShader(v,b),e.index0AttributeName!==void 0?r.bindAttribLocation(v,0,e.index0AttributeName):e.hasPositionAttribute===!0&&r.bindAttribLocation(v,0,"position"),r.linkProgram(v);function S(P){if(i.debug.checkShaderErrors){let N=r.getProgramInfoLog(v)||"",U=r.getShaderInfoLog(x)||"",D=r.getShaderInfoLog(b)||"",O=N.trim(),q=U.trim(),W=D.trim(),tt=!0,Z=!0;if(r.getProgramParameter(v,r.LINK_STATUS)===!1)if(tt=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(r,v,x,b);else{let at=c_(r,x,"vertex"),lt=c_(r,b,"fragment");Kt("WebGLProgram: Shader Error "+r.getError()+" - VALIDATE_STATUS "+r.getProgramParameter(v,r.VALIDATE_STATUS)+`

Material Name: `+P.name+`
Material Type: `+P.type+`

Program Info Log: `+O+`
`+at+`
`+lt)}else O!==""?Rt("WebGLProgram: Program Info Log:",O):(q===""||W==="")&&(Z=!1);Z&&(P.diagnostics={runnable:tt,programLog:O,vertexShader:{log:q,prefix:g},fragmentShader:{log:W,prefix:m}})}r.deleteShader(x),r.deleteShader(b),y=new rl(r,v),T=_E(r,v)}let y;this.getUniforms=function(){return y===void 0&&S(this),y};let T;this.getAttributes=function(){return T===void 0&&S(this),T};let A=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return A===!1&&(A=r.getProgramParameter(v,cE)),A},this.destroy=function(){n.releaseStatesOfProgram(this),r.deleteProgram(v),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=hE++,this.cacheKey=t,this.usedTimes=1,this.program=v,this.vertexShader=x,this.fragmentShader=b,this}var FE=0,_0=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,n){let r=this._getShaderCacheForMaterial(t);return r.has(e)===!1&&(r.add(e),e.usedTimes++),r.has(n)===!1&&(r.add(n),n.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let n of e)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,n=e.get(t);return n===void 0&&(n=new Set,e.set(t,n)),n}_getShaderStage(t){let e=this.shaderCache,n=e.get(t);return n===void 0&&(n=new y0(t),e.set(t,n)),n}},y0=class{constructor(t){this.id=FE++,this.code=t,this.usedTimes=0}};function UE(i){return i===Qr||i===tl||i===el}function BE(i,t,e,n,r,s){let o=new Qs,a=new _0,l=new Set,c=[],h=new Map,u=n.logarithmicDepthBuffer,f=n.precision,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function p(y){return l.add(y),y===0?"uv":`uv${y}`}function v(y,T,A,P,N,U){let D=P.fog,O=N.geometry,q=y.isMeshStandardMaterial||y.isMeshLambertMaterial||y.isMeshPhongMaterial?P.environment:null,W=y.isMeshStandardMaterial||y.isMeshLambertMaterial&&!y.envMap||y.isMeshPhongMaterial&&!y.envMap,tt=t.get(y.envMap||q,W),Z=tt&&tt.mapping===_o?tt.image.height:null,at=d[y.type];y.precision!==null&&(f=n.getMaxPrecision(y.precision),f!==y.precision&&Rt("WebGLProgram.getParameters:",y.precision,"not supported, using",f,"instead."));let lt=O.morphAttributes.position||O.morphAttributes.normal||O.morphAttributes.color,Bt=lt!==void 0?lt.length:0,Ct=0;O.morphAttributes.position!==void 0&&(Ct=1),O.morphAttributes.normal!==void 0&&(Ct=2),O.morphAttributes.color!==void 0&&(Ct=3);let ae,ie,ee,it;if(at){let Me=dr[at];ae=Me.vertexShader,ie=Me.fragmentShader}else{ae=y.vertexShader,ie=y.fragmentShader;let Me=a.getVertexShaderStage(y),de=a.getFragmentShaderStage(y);a.update(y,Me,de),ee=Me.id,it=de.id}let ft=i.getRenderTarget(),wt=i.state.buffers.depth.getReversed(),te=N.isInstancedMesh===!0,xt=N.isBatchedMesh===!0,zt=!!y.map,he=!!y.matcap,ut=!!tt,pt=!!y.aoMap,vt=!!y.lightMap,mt=!!y.bumpMap&&y.wireframe===!1,Mt=!!y.normalMap,Vt=!!y.displacementMap,Wt=!!y.emissiveMap,V=!!y.metalnessMap,Y=!!y.roughnessMap,I=y.anisotropy>0,X=y.clearcoat>0,rt=y.dispersion>0,R=y.retroreflectivity>0,E=y.iridescence>0,F=y.sheen>0,z=y.transmission>0,H=I&&!!y.anisotropyMap,nt=X&&!!y.clearcoatMap,ht=X&&!!y.clearcoatNormalMap,$=X&&!!y.clearcoatRoughnessMap,j=E&&!!y.iridescenceMap,gt=E&&!!y.iridescenceThicknessMap,Tt=F&&!!y.sheenColorMap,_t=F&&!!y.sheenRoughnessMap,yt=!!y.specularMap,At=!!y.specularColorMap,Ft=!!y.specularIntensityMap,Qt=z&&!!y.transmissionMap,k=z&&!!y.thicknessMap,bt=!!y.gradientMap,st=!!y.alphaMap,St=y.alphaTest>0,Et=!!y.alphaHash,dt=!!y.extensions,Ut=Xi;y.toneMapped&&(ft===null||ft.isXRRenderTarget===!0)&&(Ut=i.toneMapping);let Ht={shaderID:at,shaderType:y.type,shaderName:y.name,vertexShader:ae,fragmentShader:ie,defines:y.defines,customVertexShaderID:ee,customFragmentShaderID:it,isRawShaderMaterial:y.isRawShaderMaterial===!0,glslVersion:y.glslVersion,precision:f,batching:xt,batchingColor:xt&&N._colorsTexture!==null,instancing:te,instancingColor:te&&N.instanceColor!==null,instancingMorph:te&&N.morphTexture!==null,outputColorSpace:ft===null?i.outputColorSpace:ft.isXRRenderTarget===!0?ft.texture.colorSpace:me.workingColorSpace,alphaToCoverage:!!y.alphaToCoverage,map:zt,matcap:he,envMap:ut,envMapMode:ut&&tt.mapping,envMapCubeUVHeight:Z,aoMap:pt,lightMap:vt,bumpMap:mt,normalMap:Mt,displacementMap:Vt,emissiveMap:Wt,normalMapObjectSpace:Mt&&y.normalMapType===Gm,normalMapTangentSpace:Mt&&y.normalMapType===Ar,packedNormalMap:Mt&&y.normalMapType===Ar&&UE(y.normalMap.format),metalnessMap:V,roughnessMap:Y,anisotropy:I,anisotropyMap:H,clearcoat:X,clearcoatMap:nt,clearcoatNormalMap:ht,clearcoatRoughnessMap:$,dispersion:rt,retroreflection:R,iridescence:E,iridescenceMap:j,iridescenceThicknessMap:gt,sheen:F,sheenColorMap:Tt,sheenRoughnessMap:_t,specularMap:yt,specularColorMap:At,specularIntensityMap:Ft,transmission:z,transmissionMap:Qt,thicknessMap:k,gradientMap:bt,opaque:y.transparent===!1&&y.blending===vo&&y.alphaToCoverage===!1,alphaMap:st,alphaTest:St,alphaHash:Et,combine:y.combine,mapUv:zt&&p(y.map.channel),aoMapUv:pt&&p(y.aoMap.channel),lightMapUv:vt&&p(y.lightMap.channel),bumpMapUv:mt&&p(y.bumpMap.channel),normalMapUv:Mt&&p(y.normalMap.channel),displacementMapUv:Vt&&p(y.displacementMap.channel),emissiveMapUv:Wt&&p(y.emissiveMap.channel),metalnessMapUv:V&&p(y.metalnessMap.channel),roughnessMapUv:Y&&p(y.roughnessMap.channel),anisotropyMapUv:H&&p(y.anisotropyMap.channel),clearcoatMapUv:nt&&p(y.clearcoatMap.channel),clearcoatNormalMapUv:ht&&p(y.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:$&&p(y.clearcoatRoughnessMap.channel),iridescenceMapUv:j&&p(y.iridescenceMap.channel),iridescenceThicknessMapUv:gt&&p(y.iridescenceThicknessMap.channel),sheenColorMapUv:Tt&&p(y.sheenColorMap.channel),sheenRoughnessMapUv:_t&&p(y.sheenRoughnessMap.channel),specularMapUv:yt&&p(y.specularMap.channel),specularColorMapUv:At&&p(y.specularColorMap.channel),specularIntensityMapUv:Ft&&p(y.specularIntensityMap.channel),transmissionMapUv:Qt&&p(y.transmissionMap.channel),thicknessMapUv:k&&p(y.thicknessMap.channel),alphaMapUv:st&&p(y.alphaMap.channel),vertexTangents:!!O.attributes.tangent&&(Mt||I),vertexNormals:!!O.attributes.normal,vertexColors:y.vertexColors,vertexAlphas:y.vertexColors===!0&&!!O.attributes.color&&O.attributes.color.itemSize===4,pointsUvs:N.isPoints===!0&&!!O.attributes.uv&&(zt||st),fog:!!D,useFog:y.fog===!0,fogExp2:!!D&&D.isFogExp2,flatShading:y.wireframe===!1&&(y.flatShading===!0||O.attributes.normal===void 0&&Mt===!1&&(y.isMeshLambertMaterial||y.isMeshPhongMaterial||y.isMeshStandardMaterial||y.isMeshPhysicalMaterial)),sizeAttenuation:y.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:wt,skinning:N.isSkinnedMesh===!0,hasPositionAttribute:O.attributes.position!==void 0,morphTargets:O.morphAttributes.position!==void 0,morphNormals:O.morphAttributes.normal!==void 0,morphColors:O.morphAttributes.color!==void 0,morphTargetsCount:Bt,morphTextureStride:Ct,numSunLights:T.sun.length,numDirLights:T.directional.length,numPointLights:T.point.length,numSpotLights:T.spot.length,numSpotLightMaps:T.spotLightMap.length,numRectAreaLights:T.rectArea.length,numHemiLights:T.hemi.length,numSunLightShadows:T.sunShadowMap.length,numDirLightShadows:T.directionalShadowMap.length,numPointLightShadows:T.pointShadowMap.length,numSpotLightShadows:T.spotShadowMap.length,numSpotLightShadowsWithMaps:T.numSpotLightShadowsWithMaps,numLightProbes:T.numLightProbes,numLightProbeGrids:U.length,numClippingPlanes:s.numPlanes,numClipIntersection:s.numIntersection,dithering:y.dithering,shadowMapEnabled:i.shadowMap.enabled&&A.length>0,shadowMapType:i.shadowMap.type,toneMapping:Ut,decodeVideoTexture:zt&&y.map.isVideoTexture===!0&&me.getTransfer(y.map.colorSpace)===Te,decodeVideoTextureEmissive:Wt&&y.emissiveMap.isVideoTexture===!0&&me.getTransfer(y.emissiveMap.colorSpace)===Te,premultipliedAlpha:y.premultipliedAlpha,doubleSided:y.side===On,flipSided:y.side===Tn,useDepthPacking:y.depthPacking>=0,depthPacking:y.depthPacking||0,index0AttributeName:y.index0AttributeName,extensionClipCullDistance:dt&&y.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(dt&&y.extensions.multiDraw===!0||xt)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:y.customProgramCacheKey()};return Ht.vertexUv1s=l.has(1),Ht.vertexUv2s=l.has(2),Ht.vertexUv3s=l.has(3),l.clear(),Ht}function g(y){let T=[];if(y.shaderID?T.push(y.shaderID):(T.push(y.customVertexShaderID),T.push(y.customFragmentShaderID)),y.defines!==void 0)for(let A in y.defines)T.push(A),T.push(y.defines[A]);return y.isRawShaderMaterial===!1&&(m(T,y),w(T,y),T.push(i.outputColorSpace)),T.push(y.customProgramCacheKey),T.join()}function m(y,T){y.push(T.precision),y.push(T.outputColorSpace),y.push(T.envMapMode),y.push(T.envMapCubeUVHeight),y.push(T.mapUv),y.push(T.alphaMapUv),y.push(T.lightMapUv),y.push(T.aoMapUv),y.push(T.bumpMapUv),y.push(T.normalMapUv),y.push(T.displacementMapUv),y.push(T.emissiveMapUv),y.push(T.metalnessMapUv),y.push(T.roughnessMapUv),y.push(T.anisotropyMapUv),y.push(T.clearcoatMapUv),y.push(T.clearcoatNormalMapUv),y.push(T.clearcoatRoughnessMapUv),y.push(T.iridescenceMapUv),y.push(T.iridescenceThicknessMapUv),y.push(T.sheenColorMapUv),y.push(T.sheenRoughnessMapUv),y.push(T.specularMapUv),y.push(T.specularColorMapUv),y.push(T.specularIntensityMapUv),y.push(T.transmissionMapUv),y.push(T.thicknessMapUv),y.push(T.combine),y.push(T.fogExp2),y.push(T.sizeAttenuation),y.push(T.morphTargetsCount),y.push(T.morphAttributeCount),y.push(T.numSunLights),y.push(T.numDirLights),y.push(T.numPointLights),y.push(T.numSpotLights),y.push(T.numSpotLightMaps),y.push(T.numHemiLights),y.push(T.numRectAreaLights),y.push(T.numSunLightShadows),y.push(T.numDirLightShadows),y.push(T.numPointLightShadows),y.push(T.numSpotLightShadows),y.push(T.numSpotLightShadowsWithMaps),y.push(T.numLightProbes),y.push(T.shadowMapType),y.push(T.toneMapping),y.push(T.numClippingPlanes),y.push(T.numClipIntersection),y.push(T.depthPacking)}function w(y,T){o.disableAll(),T.instancing&&o.enable(0),T.instancingColor&&o.enable(1),T.instancingMorph&&o.enable(2),T.matcap&&o.enable(3),T.envMap&&o.enable(4),T.normalMapObjectSpace&&o.enable(5),T.normalMapTangentSpace&&o.enable(6),T.clearcoat&&o.enable(7),T.iridescence&&o.enable(8),T.alphaTest&&o.enable(9),T.vertexColors&&o.enable(10),T.vertexAlphas&&o.enable(11),T.vertexUv1s&&o.enable(12),T.vertexUv2s&&o.enable(13),T.vertexUv3s&&o.enable(14),T.vertexTangents&&o.enable(15),T.anisotropy&&o.enable(16),T.alphaHash&&o.enable(17),T.batching&&o.enable(18),T.dispersion&&o.enable(19),T.retroreflection&&o.enable(24),T.batchingColor&&o.enable(20),T.gradientMap&&o.enable(21),T.packedNormalMap&&o.enable(22),T.vertexNormals&&o.enable(23),y.push(o.mask),o.disableAll(),T.fog&&o.enable(0),T.useFog&&o.enable(1),T.flatShading&&o.enable(2),T.logarithmicDepthBuffer&&o.enable(3),T.reversedDepthBuffer&&o.enable(4),T.skinning&&o.enable(5),T.morphTargets&&o.enable(6),T.morphNormals&&o.enable(7),T.morphColors&&o.enable(8),T.premultipliedAlpha&&o.enable(9),T.shadowMapEnabled&&o.enable(10),T.doubleSided&&o.enable(11),T.flipSided&&o.enable(12),T.useDepthPacking&&o.enable(13),T.dithering&&o.enable(14),T.transmission&&o.enable(15),T.sheen&&o.enable(16),T.opaque&&o.enable(17),T.pointsUvs&&o.enable(18),T.decodeVideoTexture&&o.enable(19),T.decodeVideoTextureEmissive&&o.enable(20),T.alphaToCoverage&&o.enable(21),T.numLightProbeGrids>0&&o.enable(22),T.hasPositionAttribute&&o.enable(23),y.push(o.mask)}function M(y){let T=d[y.type],A;if(T){let P=dr[T];A=Rr.clone(P.uniforms)}else A=y.uniforms;return A}function _(y,T){let A=h.get(T);return A!==void 0?++A.usedTimes:(A=new NE(i,T,y,r),c.push(A),h.set(T,A)),A}function x(y){if(--y.usedTimes===0){let T=c.indexOf(y);c[T]=c[c.length-1],c.pop(),h.delete(y.cacheKey),y.destroy()}}function b(y){a.remove(y)}function S(){a.dispose()}return{getParameters:v,getProgramCacheKey:g,getUniforms:M,acquireProgram:_,releaseProgram:x,releaseShaderCache:b,programs:c,dispose:S}}function OE(){let i=new WeakMap;function t(o){return i.has(o)}function e(o){let a=i.get(o);return a===void 0&&(a={},i.set(o,a)),a}function n(o){i.delete(o)}function r(o,a,l){i.get(o)[a]=l}function s(){i=new WeakMap}return{has:t,get:e,remove:n,update:r,dispose:s}}function zE(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.material.id!==t.material.id?i.material.id-t.material.id:i.materialVariant!==t.materialVariant?i.materialVariant-t.materialVariant:i.z!==t.z?i.z-t.z:i.id-t.id}function p_(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.z!==t.z?t.z-i.z:i.id-t.id}function m_(){let i=[],t=0,e=[],n=[],r=[];function s(){t=0,e.length=0,n.length=0,r.length=0}function o(f){let d=0;return f.isInstancedMesh&&(d+=2),f.isSkinnedMesh&&(d+=1),d}function a(f,d,p,v,g,m){let w=i[t];return w===void 0?(w={id:f.id,object:f,geometry:d,material:p,materialVariant:o(f),groupOrder:v,renderOrder:f.renderOrder,z:g,group:m},i[t]=w):(w.id=f.id,w.object=f,w.geometry=d,w.material=p,w.materialVariant=o(f),w.groupOrder=v,w.renderOrder=f.renderOrder,w.z=g,w.group=m),t++,w}function l(f,d,p,v,g,m,w){w.reversedDepth===!0&&(g=-g);let M=a(f,d,p,v,g,m);p.transmission>0?n.push(M):p.transparent===!0?r.push(M):e.push(M)}function c(f,d,p,v,g,m){let w=a(f,d,p,v,g,m);p.transmission>0?n.unshift(w):p.transparent===!0?r.unshift(w):e.unshift(w)}function h(f,d){e.length>1&&e.sort(f||zE),n.length>1&&n.sort(d||p_),r.length>1&&r.sort(d||p_)}function u(){for(let f=t,d=i.length;f<d;f++){let p=i[f];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:e,transmissive:n,transparent:r,init:s,push:l,unshift:c,finish:u,sort:h}}function kE(){let i=new WeakMap;function t(n,r){let s=i.get(n),o;return s===void 0?(o=new m_,i.set(n,[o])):r>=s.length?(o=new m_,s.push(o)):o=s[r],o}function e(){i=new WeakMap}return{get:t,dispose:e}}function HE(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new L,color:new ot};break;case"SpotLight":e={position:new L,direction:new L,color:new ot,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new L,color:new ot,distance:0,decay:0};break;case"HemisphereLight":e={direction:new L,skyColor:new ot,groundColor:new ot};break;case"RectAreaLight":e={color:new ot,position:new L,halfWidth:new L,halfHeight:new L};break}return i[t.id]=e,e}}}function GE(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new et};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new et};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new et,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[t.id]=e,e}}}var VE=0;function WE(i,t){return(t.castShadow?2:0)-(i.castShadow?2:0)+(t.map?1:0)-(i.map?1:0)}function XE(i){let t=new HE,e=GE(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)n.probe.push(new L);let r=new L,s=new Gt,o=new Gt;function a(c){let h=0,u=0,f=0;for(let N=0;N<9;N++)n.probe[N].set(0,0,0);let d=0,p=0,v=0,g=0,m=0,w=0,M=0,_=0,x=0,b=0,S=0,y=0,T=0,A=0;c.sort(WE);for(let N=0,U=c.length;N<U;N++){let D=c[N],O=D.color,q=D.intensity,W=D.distance,tt=null;if(D.shadow&&D.shadow.map&&(D.shadow.map.texture.format===Qr?tt=D.shadow.map.texture:tt=D.shadow.map.depthTexture||D.shadow.map.texture),D.isAmbientLight)h+=O.r*q,u+=O.g*q,f+=O.b*q;else if(D.isLightProbe){for(let Z=0;Z<9;Z++)n.probe[Z].addScaledVector(D.sh.coefficients[Z],q);A++}else if(D.isSunLight){let Z=t.get(D);if(Z.color.copy(D.color).multiplyScalar(D.intensity),D.castShadow){let at=D.shadow,lt=e.get(D);lt.shadowIntensity=at.intensity,lt.shadowBias=at.bias,lt.shadowNormalBias=at.normalBias,lt.shadowRadius=at.radius,lt.shadowMapSize.copy(at.mapSize).multiply(at.getFrameExtents()),n.sunShadow[p]=lt,n.sunShadowMap[p]=tt;let Bt=at.getViewportCount();for(let Ct=0;Ct<Bt;Ct++)n.sunShadowMatrix[v+Ct]=at.getMatrix(Ct),n.sunShadowCascade[v+Ct]=at._cascadeData[Ct];v+=Bt,p++}n.sun[d]=Z,d++}else if(D.isDirectionalLight){let Z=t.get(D);if(Z.color.copy(D.color).multiplyScalar(D.intensity),D.castShadow){let at=D.shadow,lt=e.get(D);lt.shadowIntensity=at.intensity,lt.shadowBias=at.bias,lt.shadowNormalBias=at.normalBias,lt.shadowRadius=at.radius,lt.shadowMapSize=at.mapSize,n.directionalShadow[g]=lt,n.directionalShadowMap[g]=tt,n.directionalShadowMatrix[g]=D.shadow.matrix,x++}n.directional[g]=Z,g++}else if(D.isSpotLight){let Z=t.get(D);Z.position.setFromMatrixPosition(D.matrixWorld),Z.color.copy(O).multiplyScalar(q),Z.distance=W,Z.coneCos=Math.cos(D.angle),Z.penumbraCos=Math.cos(D.angle*(1-D.penumbra)),Z.decay=D.decay,n.spot[w]=Z;let at=D.shadow;if(D.map&&(n.spotLightMap[y]=D.map,y++,at.updateMatrices(D),D.castShadow&&T++),n.spotLightMatrix[w]=at.matrix,D.castShadow){let lt=e.get(D);lt.shadowIntensity=at.intensity,lt.shadowBias=at.bias,lt.shadowNormalBias=at.normalBias,lt.shadowRadius=at.radius,lt.shadowMapSize=at.mapSize,n.spotShadow[w]=lt,n.spotShadowMap[w]=tt,S++}w++}else if(D.isRectAreaLight){let Z=t.get(D);Z.color.copy(O).multiplyScalar(q),Z.halfWidth.set(D.width*.5,0,0),Z.halfHeight.set(0,D.height*.5,0),n.rectArea[M]=Z,M++}else if(D.isPointLight){let Z=t.get(D);if(Z.color.copy(D.color).multiplyScalar(D.intensity),Z.distance=D.distance,Z.decay=D.decay,D.castShadow){let at=D.shadow,lt=e.get(D);lt.shadowIntensity=at.intensity,lt.shadowBias=at.bias,lt.shadowNormalBias=at.normalBias,lt.shadowRadius=at.radius,lt.shadowMapSize=at.mapSize,lt.shadowCameraNear=at.camera.near,lt.shadowCameraFar=at.camera.far,n.pointShadow[m]=lt,n.pointShadowMap[m]=tt,n.pointShadowMatrix[m]=D.shadow.matrix,b++}n.point[m]=Z,m++}else if(D.isHemisphereLight){let Z=t.get(D);Z.skyColor.copy(D.color).multiplyScalar(q),Z.groundColor.copy(D.groundColor).multiplyScalar(q),n.hemi[_]=Z,_++}}M>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=Lt.LTC_FLOAT_1,n.rectAreaLTC2=Lt.LTC_FLOAT_2):(n.rectAreaLTC1=Lt.LTC_HALF_1,n.rectAreaLTC2=Lt.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=u,n.ambient[2]=f;let P=n.hash;(P.sunLength!==d||P.directionalLength!==g||P.pointLength!==m||P.spotLength!==w||P.rectAreaLength!==M||P.hemiLength!==_||P.numSunShadows!==p||P.numDirectionalShadows!==x||P.numPointShadows!==b||P.numSpotShadows!==S||P.numSpotMaps!==y||P.numLightProbes!==A)&&(n.sun.length=d,n.directional.length=g,n.spot.length=w,n.rectArea.length=M,n.point.length=m,n.hemi.length=_,n.sunShadow.length=p,n.sunShadowMap.length=p,n.sunShadowMatrix.length=v,n.sunShadowCascade.length=v,n.directionalShadow.length=x,n.directionalShadowMap.length=x,n.directionalShadowMatrix.length=x,n.pointShadow.length=b,n.pointShadowMap.length=b,n.pointShadowMatrix.length=b,n.spotShadow.length=S,n.spotShadowMap.length=S,n.spotLightMatrix.length=S+y-T,n.spotLightMap.length=y,n.numSpotLightShadowsWithMaps=T,n.numLightProbes=A,P.sunLength=d,P.directionalLength=g,P.pointLength=m,P.spotLength=w,P.rectAreaLength=M,P.hemiLength=_,P.numSunShadows=p,P.numDirectionalShadows=x,P.numPointShadows=b,P.numSpotShadows=S,P.numSpotMaps=y,P.numLightProbes=A,n.version=VE++)}function l(c,h){let u=0,f=0,d=0,p=0,v=0,g=0,m=h.matrixWorldInverse;for(let w=0,M=c.length;w<M;w++){let _=c[w];if(_.isSunLight){let x=n.sun[u];x.direction.setFromMatrixPosition(_.matrixWorld),x.direction.transformDirection(m),u++}else if(_.isDirectionalLight){let x=n.directional[f];x.direction.setFromMatrixPosition(_.matrixWorld),r.setFromMatrixPosition(_.target.matrixWorld),x.direction.sub(r),x.direction.transformDirection(m),f++}else if(_.isSpotLight){let x=n.spot[p];x.position.setFromMatrixPosition(_.matrixWorld),x.position.applyMatrix4(m),x.direction.setFromMatrixPosition(_.matrixWorld),r.setFromMatrixPosition(_.target.matrixWorld),x.direction.sub(r),x.direction.transformDirection(m),p++}else if(_.isRectAreaLight){let x=n.rectArea[v];x.position.setFromMatrixPosition(_.matrixWorld),x.position.applyMatrix4(m),o.identity(),s.copy(_.matrixWorld),s.premultiply(m),o.extractRotation(s),x.halfWidth.set(_.width*.5,0,0),x.halfHeight.set(0,_.height*.5,0),x.halfWidth.applyMatrix4(o),x.halfHeight.applyMatrix4(o),v++}else if(_.isPointLight){let x=n.point[d];x.position.setFromMatrixPosition(_.matrixWorld),x.position.applyMatrix4(m),d++}else if(_.isHemisphereLight){let x=n.hemi[g];x.direction.setFromMatrixPosition(_.matrixWorld),x.direction.transformDirection(m),g++}}}return{setup:a,setupView:l,state:n}}function g_(i){let t=new XE(i),e=[],n=[],r=[];function s(f){u.camera=f,e.length=0,n.length=0,r.length=0}function o(f){e.push(f)}function a(f){n.push(f)}function l(f){r.push(f)}function c(){t.setup(e)}function h(f){t.setupView(e,f)}let u={lightsArray:e,shadowsArray:n,lightProbeGridArray:r,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:s,state:u,setupLights:c,setupLightsView:h,pushLight:o,pushShadow:a,pushLightProbeGrid:l}}function qE(i){let t=new WeakMap;function e(r,s=0){let o=t.get(r),a;return o===void 0?(a=new g_(i),t.set(r,[a])):s>=o.length?(a=new g_(i),o.push(a)):a=o[s],a}function n(){t=new WeakMap}return{get:e,dispose:n}}var YE=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,$E=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,ZE=[new L(1,0,0),new L(-1,0,0),new L(0,1,0),new L(0,-1,0),new L(0,0,1),new L(0,0,-1)],KE=[new L(0,-1,0),new L(0,-1,0),new L(0,0,1),new L(0,0,-1),new L(0,-1,0),new L(0,-1,0)],x_=new Gt,Uh=new L,d0=new L;function JE(i,t,e){let n=new Sr,r=new et,s=new et,o=new ye,a=new Ia,l=new La,c={},h=e.maxTextureSize,u={[Kr]:Tn,[Tn]:Kr,[On]:On},f=new Ae({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new et},radius:{value:4}},vertexShader:YE,fragmentShader:$E}),d=f.clone();d.defines.HORIZONTAL_PASS=1;let p=new Pt;p.setAttribute("position",new le(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let v=new It(p,f),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ws;let m=this.type;this.render=function(b,S,y){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||b.length===0)return;this.type===dm&&(Rt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ws);let T=i.getRenderTarget(),A=i.getActiveCubeFace(),P=i.getActiveMipmapLevel(),N=i.state;N.setBlending(Pi),N.buffers.depth.getReversed()===!0?N.buffers.color.setClear(0,0,0,0):N.buffers.color.setClear(1,1,1,1),N.buffers.depth.setTest(!0),N.setScissorTest(!1);let U=m!==this.type;U&&S.traverse(function(D){D.material&&(Array.isArray(D.material)?D.material.forEach(O=>O.needsUpdate=!0):D.material.needsUpdate=!0)});for(let D=0,O=b.length;D<O;D++){let q=b[D],W=q.shadow;if(W===void 0){Rt("WebGLShadowMap:",q,"has no shadow.");continue}if(W.autoUpdate===!1&&W.needsUpdate===!1)continue;r.copy(W.mapSize);let tt=W.getFrameExtents();r.multiply(tt),s.copy(W.mapSize),(r.x>h||r.y>h)&&(r.x>h&&(s.x=Math.floor(h/tt.x),r.x=s.x*tt.x,W.mapSize.x=s.x),r.y>h&&(s.y=Math.floor(h/tt.y),r.y=s.y*tt.y,W.mapSize.y=s.y));let Z=i.state.buffers.depth.getReversed();if(W.camera._reversedDepth=Z,W.map===null||U===!0){if(W.map!==null&&(W.map.depthTexture!==null&&(W.map.depthTexture.dispose(),W.map.depthTexture=null),W.map.dispose()),this.type===xo){if(q.isPointLight){Rt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}W.map=new ze(r.x,r.y,{format:Qr,type:ln,minFilter:be,magFilter:be,generateMipmaps:!1}),W.map.texture.name=q.name+".shadowMap",W.map.depthTexture=new cr(r.x,r.y,yn),W.map.depthTexture.name=q.name+".shadowMapDepth",W.map.depthTexture.format=sr,W.map.depthTexture.compareFunction=null,W.map.depthTexture.minFilter=Ke,W.map.depthTexture.magFilter=Ke}else q.isPointLight?(W.map=new Oh(r.x),W.map.depthTexture=new oc(r.x,Di)):(W.map=new ze(r.x,r.y),W.map.depthTexture=new cr(r.x,r.y,Di)),W.map.depthTexture.name=q.name+".shadowMap",W.map.depthTexture.format=sr,this.type===ws?(W.map.depthTexture.compareFunction=Z?Dh:Ph,W.map.depthTexture.minFilter=be,W.map.depthTexture.magFilter=be):(W.map.depthTexture.compareFunction=null,W.map.depthTexture.minFilter=Ke,W.map.depthTexture.magFilter=Ke);W.camera.updateProjectionMatrix()}W.map.isWebGLCubeRenderTarget!==!0&&(W.map.width!==r.x||W.map.height!==r.y)&&W.map.setSize(r.x,r.y);let at=W.map.isWebGLCubeRenderTarget?6:W.getViewportCount();q.isPointLight!==!0&&W.updateMatrices(q,y);for(let lt=0;lt<at;lt++){let Bt=W.getCamera(lt);if(q.isPointLight){let Ct=W.camera,ae=W.matrix,ie=q.distance||Ct.far;ie!==Ct.far&&(Ct.far=ie,Ct.updateProjectionMatrix()),Uh.setFromMatrixPosition(q.matrixWorld),Ct.position.copy(Uh),d0.copy(Ct.position),d0.add(ZE[lt]),Ct.up.copy(KE[lt]),Ct.lookAt(d0),Ct.updateMatrixWorld(),ae.makeTranslation(-Uh.x,-Uh.y,-Uh.z),x_.multiplyMatrices(Ct.projectionMatrix,Ct.matrixWorldInverse),W._frustum.setFromProjectionMatrix(x_,Ct.coordinateSystem,Ct.reversedDepth)}if(W.map.isWebGLCubeRenderTarget)i.setRenderTarget(W.map,lt),i.clear();else{lt===0&&(i.setRenderTarget(W.map),i.clear());let Ct=W.getViewport(lt);o.set(s.x*Ct.x,s.y*Ct.y,s.x*Ct.z,s.y*Ct.w),N.viewport(o)}n=W.getFrustum(lt),_(S,y,Bt,q,this.type)}W.isPointLightShadow!==!0&&this.type===xo&&w(W,y),W.needsUpdate=!1}m=this.type,g.needsUpdate=!1,i.setRenderTarget(T,A,P)};function w(b,S){let y=t.update(v);f.defines.VSM_SAMPLES!==b.blurSamples&&(f.defines.VSM_SAMPLES=b.blurSamples,d.defines.VSM_SAMPLES=b.blurSamples,f.needsUpdate=!0,d.needsUpdate=!0),b.mapPass===null?b.mapPass=new ze(r.x,r.y,{format:Qr,type:ln}):(b.mapPass.width!==b.map.width||b.mapPass.height!==b.map.height)&&b.mapPass.setSize(b.map.width,b.map.height),f.uniforms.shadow_pass.value=b.map.depthTexture,f.uniforms.resolution.value.set(b.map.width,b.map.height),f.uniforms.radius.value=b.radius,i.setRenderTarget(b.mapPass),i.clear(),i.renderBufferDirect(S,null,y,f,v,null),d.uniforms.shadow_pass.value=b.mapPass.texture,d.uniforms.resolution.value.set(b.map.width,b.map.height),d.uniforms.radius.value=b.radius,i.setRenderTarget(b.map),i.clear(),i.renderBufferDirect(S,null,y,d,v,null)}function M(b,S,y,T){let A=null,P=y.isPointLight===!0?b.customDistanceMaterial:b.customDepthMaterial;if(P!==void 0)A=P;else if(A=y.isPointLight===!0?l:a,i.localClippingEnabled&&S.clipShadows===!0&&Array.isArray(S.clippingPlanes)&&S.clippingPlanes.length!==0||S.displacementMap&&S.displacementScale!==0||S.alphaMap&&S.alphaTest>0||S.map&&S.alphaTest>0||S.alphaToCoverage===!0){let N=A.uuid,U=S.uuid,D=c[N];D===void 0&&(D={},c[N]=D);let O=D[U];O===void 0&&(O=A.clone(),D[U]=O,S.addEventListener("dispose",x)),A=O}if(A.visible=S.visible,A.wireframe=S.wireframe,T===xo?A.side=S.shadowSide!==null?S.shadowSide:S.side:A.side=S.shadowSide!==null?S.shadowSide:u[S.side],A.alphaMap=S.alphaMap,A.alphaTest=S.alphaToCoverage===!0?.5:S.alphaTest,A.map=S.map,A.clipShadows=S.clipShadows,A.clippingPlanes=S.clippingPlanes,A.clipIntersection=S.clipIntersection,A.displacementMap=S.displacementMap,A.displacementScale=S.displacementScale,A.displacementBias=S.displacementBias,A.wireframeLinewidth=S.wireframeLinewidth,A.linewidth=S.linewidth,y.isPointLight===!0&&A.isMeshDistanceMaterial===!0){let N=i.properties.get(A);N.light=y}return A}function _(b,S,y,T,A){if(b.visible===!1)return;if(b.layers.test(S.layers)&&(b.isMesh||b.isLine||b.isPoints)&&(b.castShadow||b.receiveShadow&&A===xo)&&(!b.frustumCulled||b.intersectsFrustum(n))){b.modelViewMatrix.multiplyMatrices(y.matrixWorldInverse,b.matrixWorld);let U=t.update(b),D=b.material;if(Array.isArray(D)){let O=U.groups;for(let q=0,W=O.length;q<W;q++){let tt=O[q],Z=D[tt.materialIndex];if(Z&&Z.visible){let at=M(b,Z,T,A);b.onBeforeShadow(i,b,S,y,U,at,tt),i.renderBufferDirect(y,null,U,at,b,tt),b.onAfterShadow(i,b,S,y,U,at,tt)}}}else if(D.visible){let O=M(b,D,T,A);b.onBeforeShadow(i,b,S,y,U,O,null),i.renderBufferDirect(y,null,U,O,b,null),b.onAfterShadow(i,b,S,y,U,O,null)}}let N=b.children;for(let U=0,D=N.length;U<D;U++)_(N[U],S,y,T,A)}function x(b){b.target.removeEventListener("dispose",x);for(let y in c){let T=c[y],A=b.target.uuid;A in T&&(T[A].dispose(),delete T[A])}}}function jE(i,t){function e(){let k=!1,bt=new ye,st=null,St=new ye(0,0,0,0);return{setMask:function(Et){st!==Et&&!k&&(i.colorMask(Et,Et,Et,Et),st=Et)},setLocked:function(Et){k=Et},setClear:function(Et,dt,Ut,Ht,Me){Me===!0&&(Et*=Ht,dt*=Ht,Ut*=Ht),bt.set(Et,dt,Ut,Ht),St.equals(bt)===!1&&(i.clearColor(Et,dt,Ut,Ht),St.copy(bt))},reset:function(){k=!1,st=null,St.set(-1,0,0,0)}}}function n(){let k=!1,bt=!1,st=null,St=null,Et=null;return{setReversed:function(dt){if(bt!==dt){let Ut=t.get("EXT_clip_control");dt?Ut.clipControlEXT(Ut.LOWER_LEFT_EXT,Ut.ZERO_TO_ONE_EXT):Ut.clipControlEXT(Ut.LOWER_LEFT_EXT,Ut.NEGATIVE_ONE_TO_ONE_EXT),bt=dt;let Ht=Et;Et=null,this.setClear(Ht)}},getReversed:function(){return bt},setTest:function(dt){dt?ft(i.DEPTH_TEST):wt(i.DEPTH_TEST)},setMask:function(dt){st!==dt&&!k&&(i.depthMask(dt),st=dt)},setFunc:function(dt){if(bt&&(dt=kv[dt]),St!==dt){switch(dt){case Gl:i.depthFunc(i.NEVER);break;case Vl:i.depthFunc(i.ALWAYS);break;case Wl:i.depthFunc(i.LESS);break;case Ks:i.depthFunc(i.LEQUAL);break;case Xl:i.depthFunc(i.EQUAL);break;case ql:i.depthFunc(i.GEQUAL);break;case Yl:i.depthFunc(i.GREATER);break;case $l:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}St=dt}},setLocked:function(dt){k=dt},setClear:function(dt){Et!==dt&&(Et=dt,bt&&(dt=1-dt),i.clearDepth(dt))},reset:function(){k=!1,st=null,St=null,Et=null,bt=!1}}}function r(){let k=!1,bt=null,st=null,St=null,Et=null,dt=null,Ut=null,Ht=null,Me=null;return{setTest:function(de){k||(de?ft(i.STENCIL_TEST):wt(i.STENCIL_TEST))},setMask:function(de){bt!==de&&!k&&(i.stencilMask(de),bt=de)},setFunc:function(de,Fn,ri){(st!==de||St!==Fn||Et!==ri)&&(i.stencilFunc(de,Fn,ri),st=de,St=Fn,Et=ri)},setOp:function(de,Fn,ri){(dt!==de||Ut!==Fn||Ht!==ri)&&(i.stencilOp(de,Fn,ri),dt=de,Ut=Fn,Ht=ri)},setLocked:function(de){k=de},setClear:function(de){Me!==de&&(i.clearStencil(de),Me=de)},reset:function(){k=!1,bt=null,st=null,St=null,Et=null,dt=null,Ut=null,Ht=null,Me=null}}}let s=new e,o=new n,a=new r,l=new WeakMap,c=new WeakMap,h={},u={},f={},d=new WeakMap,p=[],v=null,g=!1,m=null,w=null,M=null,_=null,x=null,b=null,S=null,y=new ot(0,0,0),T=0,A=!1,P=null,N=null,U=null,D=null,O=null,q=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),W=!1,tt=0,Z=i.getParameter(i.VERSION);Z.indexOf("WebGL")!==-1?(tt=parseFloat(/^WebGL (\d)/.exec(Z)[1]),W=tt>=1):Z.indexOf("OpenGL ES")!==-1&&(tt=parseFloat(/^OpenGL ES (\d)/.exec(Z)[1]),W=tt>=2);let at=null,lt={},Bt=i.getParameter(i.SCISSOR_BOX),Ct=i.getParameter(i.VIEWPORT),ae=new ye().fromArray(Bt),ie=new ye().fromArray(Ct);function ee(k,bt,st,St){let Et=new Uint8Array(4),dt=i.createTexture();i.bindTexture(k,dt),i.texParameteri(k,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(k,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let Ut=0;Ut<st;Ut++)k===i.TEXTURE_3D||k===i.TEXTURE_2D_ARRAY?i.texImage3D(bt,0,i.RGBA,1,1,St,0,i.RGBA,i.UNSIGNED_BYTE,Et):i.texImage2D(bt+Ut,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,Et);return dt}let it={};it[i.TEXTURE_2D]=ee(i.TEXTURE_2D,i.TEXTURE_2D,1),it[i.TEXTURE_CUBE_MAP]=ee(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),it[i.TEXTURE_2D_ARRAY]=ee(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),it[i.TEXTURE_3D]=ee(i.TEXTURE_3D,i.TEXTURE_3D,1,1),s.setClear(0,0,0,1),o.setClear(1),a.setClear(0),ft(i.DEPTH_TEST),o.setFunc(Ks),mt(!1),Mt(pd),ft(i.CULL_FACE),pt(Pi);function ft(k){h[k]!==!0&&(i.enable(k),h[k]=!0)}function wt(k){h[k]!==!1&&(i.disable(k),h[k]=!1)}function te(k,bt){return f[k]!==bt?(i.bindFramebuffer(k,bt),f[k]=bt,k===i.DRAW_FRAMEBUFFER&&(f[i.FRAMEBUFFER]=bt),k===i.FRAMEBUFFER&&(f[i.DRAW_FRAMEBUFFER]=bt),!0):!1}function xt(k,bt){let st=p,St=!1;if(k){st=d.get(bt),st===void 0&&(st=[],d.set(bt,st));let Et=k.textures;if(st.length!==Et.length||st[0]!==i.COLOR_ATTACHMENT0){for(let dt=0,Ut=Et.length;dt<Ut;dt++)st[dt]=i.COLOR_ATTACHMENT0+dt;st.length=Et.length,St=!0}}else st[0]!==i.BACK&&(st[0]=i.BACK,St=!0);St&&i.drawBuffers(st)}function zt(k){return v!==k?(i.useProgram(k),v=k,!0):!1}let he={[Es]:i.FUNC_ADD,[mm]:i.FUNC_SUBTRACT,[gm]:i.FUNC_REVERSE_SUBTRACT};he[xm]=i.MIN,he[vm]=i.MAX;let ut={[_m]:i.ZERO,[ym]:i.ONE,[Mm]:i.SRC_COLOR,[xd]:i.SRC_ALPHA,[Am]:i.SRC_ALPHA_SATURATE,[Em]:i.DST_COLOR,[Sm]:i.DST_ALPHA,[bm]:i.ONE_MINUS_SRC_COLOR,[vd]:i.ONE_MINUS_SRC_ALPHA,[Tm]:i.ONE_MINUS_DST_COLOR,[wm]:i.ONE_MINUS_DST_ALPHA,[Rm]:i.CONSTANT_COLOR,[Cm]:i.ONE_MINUS_CONSTANT_COLOR,[Im]:i.CONSTANT_ALPHA,[Lm]:i.ONE_MINUS_CONSTANT_ALPHA};function pt(k,bt,st,St,Et,dt,Ut,Ht,Me,de){if(k===Pi){g===!0&&(wt(i.BLEND),g=!1);return}if(g===!1&&(ft(i.BLEND),g=!0),k!==pm){if(k!==m||de!==A){if((w!==Es||x!==Es)&&(i.blendEquation(i.FUNC_ADD),w=Es,x=Es),de)switch(k){case vo:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Tr:i.blendFunc(i.ONE,i.ONE);break;case md:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case gd:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:Kt("WebGLState: Invalid blending: ",k);break}else switch(k){case vo:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Tr:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case md:Kt("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case gd:Kt("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Kt("WebGLState: Invalid blending: ",k);break}M=null,_=null,b=null,S=null,y.set(0,0,0),T=0,m=k,A=de}return}Et=Et||bt,dt=dt||st,Ut=Ut||St,(bt!==w||Et!==x)&&(i.blendEquationSeparate(he[bt],he[Et]),w=bt,x=Et),(st!==M||St!==_||dt!==b||Ut!==S)&&(i.blendFuncSeparate(ut[st],ut[St],ut[dt],ut[Ut]),M=st,_=St,b=dt,S=Ut),(Ht.equals(y)===!1||Me!==T)&&(i.blendColor(Ht.r,Ht.g,Ht.b,Me),y.copy(Ht),T=Me),m=k,A=!1}function vt(k,bt){k.side===On?wt(i.CULL_FACE):ft(i.CULL_FACE);let st=k.side===Tn;bt&&(st=!st),mt(st),k.blending===vo&&k.transparent===!1?pt(Pi):pt(k.blending,k.blendEquation,k.blendSrc,k.blendDst,k.blendEquationAlpha,k.blendSrcAlpha,k.blendDstAlpha,k.blendColor,k.blendAlpha,k.premultipliedAlpha),o.setFunc(k.depthFunc),o.setTest(k.depthTest),o.setMask(k.depthWrite),s.setMask(k.colorWrite);let St=k.stencilWrite;a.setTest(St),St&&(a.setMask(k.stencilWriteMask),a.setFunc(k.stencilFunc,k.stencilRef,k.stencilFuncMask),a.setOp(k.stencilFail,k.stencilZFail,k.stencilZPass)),Wt(k.polygonOffset,k.polygonOffsetFactor,k.polygonOffsetUnits),k.alphaToCoverage===!0?ft(i.SAMPLE_ALPHA_TO_COVERAGE):wt(i.SAMPLE_ALPHA_TO_COVERAGE)}function mt(k){P!==k&&(k?i.frontFace(i.CW):i.frontFace(i.CCW),P=k)}function Mt(k){k!==um?(ft(i.CULL_FACE),k!==N&&(k===pd?i.cullFace(i.BACK):k===fm?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):wt(i.CULL_FACE),N=k}function Vt(k){k!==U&&(W&&i.lineWidth(k),U=k)}function Wt(k,bt,st){k?(ft(i.POLYGON_OFFSET_FILL),(D!==bt||O!==st)&&(D=bt,O=st,o.getReversed()&&(bt=-bt),i.polygonOffset(bt,st))):wt(i.POLYGON_OFFSET_FILL)}function V(k){k?ft(i.SCISSOR_TEST):wt(i.SCISSOR_TEST)}function Y(k){k===void 0&&(k=i.TEXTURE0+q-1),at!==k&&(i.activeTexture(k),at=k)}function I(k,bt,st){st===void 0&&(at===null?st=i.TEXTURE0+q-1:st=at);let St=lt[st];St===void 0&&(St={type:void 0,texture:void 0},lt[st]=St),(St.type!==k||St.texture!==bt)&&(at!==st&&(i.activeTexture(st),at=st),i.bindTexture(k,bt||it[k]),St.type=k,St.texture=bt)}function X(){let k=lt[at];k!==void 0&&k.type!==void 0&&(i.bindTexture(k.type,null),k.type=void 0,k.texture=void 0)}function rt(){try{i.compressedTexImage2D(...arguments)}catch(k){Kt("WebGLState:",k)}}function R(){try{i.compressedTexImage3D(...arguments)}catch(k){Kt("WebGLState:",k)}}function E(){try{i.texSubImage2D(...arguments)}catch(k){Kt("WebGLState:",k)}}function F(){try{i.texSubImage3D(...arguments)}catch(k){Kt("WebGLState:",k)}}function z(){try{i.compressedTexSubImage2D(...arguments)}catch(k){Kt("WebGLState:",k)}}function H(){try{i.compressedTexSubImage3D(...arguments)}catch(k){Kt("WebGLState:",k)}}function nt(){try{i.texStorage2D(...arguments)}catch(k){Kt("WebGLState:",k)}}function ht(){try{i.texStorage3D(...arguments)}catch(k){Kt("WebGLState:",k)}}function $(){try{i.texImage2D(...arguments)}catch(k){Kt("WebGLState:",k)}}function j(){try{i.texImage3D(...arguments)}catch(k){Kt("WebGLState:",k)}}function gt(k){return u[k]!==void 0?u[k]:i.getParameter(k)}function Tt(k,bt){u[k]!==bt&&(i.pixelStorei(k,bt),u[k]=bt)}function _t(k){ae.equals(k)===!1&&(i.scissor(k.x,k.y,k.z,k.w),ae.copy(k))}function yt(k){ie.equals(k)===!1&&(i.viewport(k.x,k.y,k.z,k.w),ie.copy(k))}function At(k,bt){let st=c.get(bt);st===void 0&&(st=new WeakMap,c.set(bt,st));let St=st.get(k);St===void 0&&(St=i.getUniformBlockIndex(bt,k.name),st.set(k,St))}function Ft(k,bt){let St=c.get(bt).get(k);l.get(bt)!==St&&(i.uniformBlockBinding(bt,St,k.__bindingPointIndex),l.set(bt,St))}function Qt(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),o.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),h={},u={},at=null,lt={},f={},d=new WeakMap,p=[],v=null,g=!1,m=null,w=null,M=null,_=null,x=null,b=null,S=null,y=new ot(0,0,0),T=0,A=!1,P=null,N=null,U=null,D=null,O=null,ae.set(0,0,i.canvas.width,i.canvas.height),ie.set(0,0,i.canvas.width,i.canvas.height),s.reset(),o.reset(),a.reset()}return{buffers:{color:s,depth:o,stencil:a},enable:ft,disable:wt,bindFramebuffer:te,drawBuffers:xt,useProgram:zt,setBlending:pt,setMaterial:vt,setFlipSided:mt,setCullFace:Mt,setLineWidth:Vt,setPolygonOffset:Wt,setScissorTest:V,activeTexture:Y,bindTexture:I,unbindTexture:X,compressedTexImage2D:rt,compressedTexImage3D:R,texImage2D:$,texImage3D:j,pixelStorei:Tt,getParameter:gt,updateUBOMapping:At,uniformBlockBinding:Ft,texStorage2D:nt,texStorage3D:ht,texSubImage2D:E,texSubImage3D:F,compressedTexSubImage2D:z,compressedTexSubImage3D:H,scissor:_t,viewport:yt,reset:Qt}}function QE(i,t,e,n,r,s,o){let a=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new et,h=new WeakMap,u=new Set,f,d=new WeakMap,p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function v(R,E){return p?new OffscreenCanvas(R,E):fa("canvas")}function g(R,E,F){let z=1,H=rt(R);if((H.width>F||H.height>F)&&(z=F/Math.max(H.width,H.height)),z<1)if(typeof HTMLImageElement<"u"&&R instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&R instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&R instanceof ImageBitmap||typeof VideoFrame<"u"&&R instanceof VideoFrame){let nt=Math.floor(z*H.width),ht=Math.floor(z*H.height);f===void 0&&(f=v(nt,ht));let $=E?v(nt,ht):f;return $.width=nt,$.height=ht,$.getContext("2d").drawImage(R,0,0,nt,ht),Rt("WebGLRenderer: Texture has been resized from ("+H.width+"x"+H.height+") to ("+nt+"x"+ht+")."),$}else return"data"in R&&Rt("WebGLRenderer: Image in DataTexture is too big ("+H.width+"x"+H.height+")."),R;return R}function m(R){return R.generateMipmaps}function w(R){i.generateMipmap(R)}function M(R){return R.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:R.isWebGL3DRenderTarget?i.TEXTURE_3D:R.isWebGLArrayRenderTarget||R.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function _(R,E,F,z,H,nt=!1){if(R!==null){if(i[R]!==void 0)return i[R];Rt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+R+"'")}let ht;z&&(ht=t.get("EXT_texture_norm16"),ht||Rt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let $=E;if(E===i.RED&&(F===i.FLOAT&&($=i.R32F),F===i.HALF_FLOAT&&($=i.R16F),F===i.UNSIGNED_BYTE&&($=i.R8),F===i.UNSIGNED_SHORT&&ht&&($=ht.R16_EXT),F===i.SHORT&&ht&&($=ht.R16_SNORM_EXT)),E===i.RED_INTEGER&&(F===i.UNSIGNED_BYTE&&($=i.R8UI),F===i.UNSIGNED_SHORT&&($=i.R16UI),F===i.UNSIGNED_INT&&($=i.R32UI),F===i.BYTE&&($=i.R8I),F===i.SHORT&&($=i.R16I),F===i.INT&&($=i.R32I)),E===i.RG&&(F===i.FLOAT&&($=i.RG32F),F===i.HALF_FLOAT&&($=i.RG16F),F===i.UNSIGNED_BYTE&&($=i.RG8),F===i.UNSIGNED_SHORT&&ht&&($=ht.RG16_EXT),F===i.SHORT&&ht&&($=ht.RG16_SNORM_EXT)),E===i.RG_INTEGER&&(F===i.UNSIGNED_BYTE&&($=i.RG8UI),F===i.UNSIGNED_SHORT&&($=i.RG16UI),F===i.UNSIGNED_INT&&($=i.RG32UI),F===i.BYTE&&($=i.RG8I),F===i.SHORT&&($=i.RG16I),F===i.INT&&($=i.RG32I)),E===i.RGB_INTEGER&&(F===i.UNSIGNED_BYTE&&($=i.RGB8UI),F===i.UNSIGNED_SHORT&&($=i.RGB16UI),F===i.UNSIGNED_INT&&($=i.RGB32UI),F===i.BYTE&&($=i.RGB8I),F===i.SHORT&&($=i.RGB16I),F===i.INT&&($=i.RGB32I)),E===i.RGBA_INTEGER&&(F===i.UNSIGNED_BYTE&&($=i.RGBA8UI),F===i.UNSIGNED_SHORT&&($=i.RGBA16UI),F===i.UNSIGNED_INT&&($=i.RGBA32UI),F===i.BYTE&&($=i.RGBA8I),F===i.SHORT&&($=i.RGBA16I),F===i.INT&&($=i.RGBA32I)),E===i.RGB&&(F===i.UNSIGNED_SHORT&&ht&&($=ht.RGB16_EXT),F===i.SHORT&&ht&&($=ht.RGB16_SNORM_EXT),F===i.UNSIGNED_INT_5_9_9_9_REV&&($=i.RGB9_E5),F===i.UNSIGNED_INT_10F_11F_11F_REV&&($=i.R11F_G11F_B10F)),E===i.RGBA){let j=nt?ua:me.getTransfer(H);F===i.FLOAT&&($=i.RGBA32F),F===i.HALF_FLOAT&&($=i.RGBA16F),F===i.UNSIGNED_BYTE&&($=j===Te?i.SRGB8_ALPHA8:i.RGBA8),F===i.UNSIGNED_SHORT&&ht&&($=ht.RGBA16_EXT),F===i.SHORT&&ht&&($=ht.RGBA16_SNORM_EXT),F===i.UNSIGNED_SHORT_4_4_4_4&&($=i.RGBA4),F===i.UNSIGNED_SHORT_5_5_5_1&&($=i.RGB5_A1)}return($===i.R16F||$===i.R32F||$===i.RG16F||$===i.RG32F||$===i.RGBA16F||$===i.RGBA32F)&&t.get("EXT_color_buffer_float"),$}function x(R,E){let F;return R?E===null||E===Di||E===bo?F=i.DEPTH24_STENCIL8:E===yn?F=i.DEPTH32F_STENCIL8:E===Mo&&(F=i.DEPTH24_STENCIL8,Rt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):E===null||E===Di||E===bo?F=i.DEPTH_COMPONENT24:E===yn?F=i.DEPTH_COMPONENT32F:E===Mo&&(F=i.DEPTH_COMPONENT16),F}function b(R,E){return m(R)===!0||R.isFramebufferTexture&&R.minFilter!==Ke&&R.minFilter!==be?Math.log2(Math.max(E.width,E.height))+1:R.mipmaps!==void 0&&R.mipmaps.length>0?R.mipmaps.length:R.isCompressedTexture&&Array.isArray(R.image)?E.mipmaps.length:1}function S(R){let E=R.target;E.removeEventListener("dispose",S),T(E),E.isVideoTexture&&h.delete(E),E.isHTMLTexture&&u.delete(E)}function y(R){let E=R.target;E.removeEventListener("dispose",y),P(E)}function T(R){let E=n.get(R);if(E.__webglInit===void 0)return;let F=R.source,z=d.get(F);if(z){let H=z[E.__cacheKey];H.usedTimes--,H.usedTimes===0&&A(R),Object.keys(z).length===0&&d.delete(F)}n.remove(R)}function A(R){let E=n.get(R);i.deleteTexture(E.__webglTexture);let F=R.source,z=d.get(F);delete z[E.__cacheKey],o.memory.textures--}function P(R){let E=n.get(R);if(R.depthTexture&&(R.depthTexture.dispose(),n.remove(R.depthTexture)),R.isWebGLCubeRenderTarget)for(let z=0;z<6;z++){if(Array.isArray(E.__webglFramebuffer[z]))for(let H=0;H<E.__webglFramebuffer[z].length;H++)i.deleteFramebuffer(E.__webglFramebuffer[z][H]);else i.deleteFramebuffer(E.__webglFramebuffer[z]);E.__webglDepthbuffer&&i.deleteRenderbuffer(E.__webglDepthbuffer[z])}else{if(Array.isArray(E.__webglFramebuffer))for(let z=0;z<E.__webglFramebuffer.length;z++)i.deleteFramebuffer(E.__webglFramebuffer[z]);else i.deleteFramebuffer(E.__webglFramebuffer);if(E.__webglDepthbuffer&&i.deleteRenderbuffer(E.__webglDepthbuffer),E.__webglMultisampledFramebuffer&&i.deleteFramebuffer(E.__webglMultisampledFramebuffer),E.__webglColorRenderbuffer)for(let z=0;z<E.__webglColorRenderbuffer.length;z++)E.__webglColorRenderbuffer[z]&&i.deleteRenderbuffer(E.__webglColorRenderbuffer[z]);E.__webglDepthRenderbuffer&&i.deleteRenderbuffer(E.__webglDepthRenderbuffer)}let F=R.textures;for(let z=0,H=F.length;z<H;z++){let nt=n.get(F[z]);nt.__webglTexture&&(i.deleteTexture(nt.__webglTexture),o.memory.textures--),n.remove(F[z])}n.remove(R)}let N=0;function U(){N=0}function D(){return N}function O(R){N=R}function q(){let R=N;return R>=r.maxTextures&&Rt("WebGLTextures: Trying to use "+(R+1)+" texture units while this GPU supports only "+r.maxTextures),N+=1,R}function W(R){let E=[];return E.push(R.wrapS),E.push(R.wrapT),E.push(R.wrapR||0),E.push(R.magFilter),E.push(R.minFilter),E.push(R.anisotropy),E.push(R.internalFormat),E.push(R.format),E.push(R.type),E.push(R.generateMipmaps),E.push(R.premultiplyAlpha),E.push(R.flipY),E.push(R.unpackAlignment),E.push(R.colorSpace),E.join()}function tt(R,E){let F=n.get(R);if(R.isVideoTexture&&I(R),R.isRenderTargetTexture===!1&&R.isExternalTexture!==!0&&R.version>0&&F.__version!==R.version){let z=R.image;if(z===null)Rt("WebGLRenderer: Texture marked for update but no image data found.");else if(z.complete===!1)Rt("WebGLRenderer: Texture marked for update but image is incomplete");else{wt(F,R,E);return}}else R.isExternalTexture&&(F.__webglTexture=R.sourceTexture?R.sourceTexture:null);e.bindTexture(i.TEXTURE_2D,F.__webglTexture,i.TEXTURE0+E)}function Z(R,E){let F=n.get(R);if(R.isRenderTargetTexture===!1&&R.version>0&&F.__version!==R.version){wt(F,R,E);return}else R.isExternalTexture&&(F.__webglTexture=R.sourceTexture?R.sourceTexture:null);e.bindTexture(i.TEXTURE_2D_ARRAY,F.__webglTexture,i.TEXTURE0+E)}function at(R,E){let F=n.get(R);if(R.isRenderTargetTexture===!1&&R.version>0&&F.__version!==R.version){wt(F,R,E);return}e.bindTexture(i.TEXTURE_3D,F.__webglTexture,i.TEXTURE0+E)}function lt(R,E){let F=n.get(R);if(R.isCubeDepthTexture!==!0&&R.version>0&&F.__version!==R.version){te(F,R,E);return}e.bindTexture(i.TEXTURE_CUBE_MAP,F.__webglTexture,i.TEXTURE0+E)}let Bt={[_n]:i.REPEAT,[li]:i.CLAMP_TO_EDGE,[la]:i.MIRRORED_REPEAT},Ct={[Ke]:i.NEAREST,[_d]:i.NEAREST_MIPMAP_NEAREST,[yo]:i.NEAREST_MIPMAP_LINEAR,[be]:i.LINEAR,[$a]:i.LINEAR_MIPMAP_NEAREST,[Nn]:i.LINEAR_MIPMAP_LINEAR},ae={[Wm]:i.NEVER,[Zm]:i.ALWAYS,[Xm]:i.LESS,[Ph]:i.LEQUAL,[qm]:i.EQUAL,[Dh]:i.GEQUAL,[Ym]:i.GREATER,[$m]:i.NOTEQUAL};function ie(R,E){if(E.type===yn&&t.has("OES_texture_float_linear")===!1&&(E.magFilter===be||E.magFilter===$a||E.magFilter===yo||E.magFilter===Nn||E.minFilter===be||E.minFilter===$a||E.minFilter===yo||E.minFilter===Nn)&&Rt("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),i.texParameteri(R,i.TEXTURE_WRAP_S,Bt[E.wrapS]),i.texParameteri(R,i.TEXTURE_WRAP_T,Bt[E.wrapT]),(R===i.TEXTURE_3D||R===i.TEXTURE_2D_ARRAY)&&i.texParameteri(R,i.TEXTURE_WRAP_R,Bt[E.wrapR]),i.texParameteri(R,i.TEXTURE_MAG_FILTER,Ct[E.magFilter]),i.texParameteri(R,i.TEXTURE_MIN_FILTER,Ct[E.minFilter]),E.compareFunction&&(i.texParameteri(R,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(R,i.TEXTURE_COMPARE_FUNC,ae[E.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(E.magFilter===Ke||E.minFilter!==yo&&E.minFilter!==Nn||E.type===yn&&t.has("OES_texture_float_linear")===!1)return;if(E.anisotropy>1||n.get(E).__currentAnisotropy){let F=t.get("EXT_texture_filter_anisotropic");i.texParameterf(R,F.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(E.anisotropy,r.getMaxAnisotropy())),n.get(E).__currentAnisotropy=E.anisotropy}}}function ee(R,E){let F=!1;R.__webglInit===void 0&&(R.__webglInit=!0,E.addEventListener("dispose",S));let z=E.source,H=d.get(z);H===void 0&&(H={},d.set(z,H));let nt=W(E);if(nt!==R.__cacheKey){H[nt]===void 0&&(H[nt]={texture:i.createTexture(),usedTimes:0},o.memory.textures++,F=!0),H[nt].usedTimes++;let ht=H[R.__cacheKey];ht!==void 0&&(H[R.__cacheKey].usedTimes--,ht.usedTimes===0&&A(E)),R.__cacheKey=nt,R.__webglTexture=H[nt].texture}return F}function it(R,E,F){return Math.floor(Math.floor(R/F)/E)}function ft(R,E,F,z){let nt=R.updateRanges;if(nt.length===0)e.texSubImage2D(i.TEXTURE_2D,0,0,0,E.width,E.height,F,z,E.data);else{nt.sort((Tt,_t)=>Tt.start-_t.start);let ht=0;for(let Tt=1;Tt<nt.length;Tt++){let _t=nt[ht],yt=nt[Tt],At=_t.start+_t.count,Ft=it(yt.start,E.width,4),Qt=it(_t.start,E.width,4);yt.start<=At+1&&Ft===Qt&&it(yt.start+yt.count-1,E.width,4)===Ft?_t.count=Math.max(_t.count,yt.start+yt.count-_t.start):(++ht,nt[ht]=yt)}nt.length=ht+1;let $=e.getParameter(i.UNPACK_ROW_LENGTH),j=e.getParameter(i.UNPACK_SKIP_PIXELS),gt=e.getParameter(i.UNPACK_SKIP_ROWS);e.pixelStorei(i.UNPACK_ROW_LENGTH,E.width);for(let Tt=0,_t=nt.length;Tt<_t;Tt++){let yt=nt[Tt],At=Math.floor(yt.start/4),Ft=Math.ceil(yt.count/4),Qt=At%E.width,k=Math.floor(At/E.width),bt=Ft,st=1;e.pixelStorei(i.UNPACK_SKIP_PIXELS,Qt),e.pixelStorei(i.UNPACK_SKIP_ROWS,k),e.texSubImage2D(i.TEXTURE_2D,0,Qt,k,bt,st,F,z,E.data)}R.clearUpdateRanges(),e.pixelStorei(i.UNPACK_ROW_LENGTH,$),e.pixelStorei(i.UNPACK_SKIP_PIXELS,j),e.pixelStorei(i.UNPACK_SKIP_ROWS,gt)}}function wt(R,E,F){let z=i.TEXTURE_2D;(E.isDataArrayTexture||E.isCompressedArrayTexture)&&(z=i.TEXTURE_2D_ARRAY),E.isData3DTexture&&(z=i.TEXTURE_3D);let H=ee(R,E),nt=E.source;e.bindTexture(z,R.__webglTexture,i.TEXTURE0+F);let ht=n.get(nt);if(nt.version!==ht.__version||H===!0){if(e.activeTexture(i.TEXTURE0+F),(typeof ImageBitmap<"u"&&E.image instanceof ImageBitmap)===!1){let st=me.getPrimaries(me.workingColorSpace),St=E.colorSpace===dn?null:me.getPrimaries(E.colorSpace),Et=E.colorSpace===dn||st===St?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,E.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,E.premultiplyAlpha),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,Et)}e.pixelStorei(i.UNPACK_ALIGNMENT,E.unpackAlignment);let j=g(E.image,!1,r.maxTextureSize);j=X(E,j);let gt=s.convert(E.format,E.colorSpace),Tt=s.convert(E.type),_t=_(E.internalFormat,gt,Tt,E.normalized,E.colorSpace,E.isVideoTexture);ie(z,E);let yt,At=E.mipmaps,Ft=E.isVideoTexture!==!0,Qt=ht.__version===void 0||H===!0,k=nt.dataReady,bt=b(E,j);if(E.isDepthTexture)_t=x(E.format===jr,E.type),Qt&&(Ft?e.texStorage2D(i.TEXTURE_2D,1,_t,j.width,j.height):e.texImage2D(i.TEXTURE_2D,0,_t,j.width,j.height,0,gt,Tt,null));else if(E.isDataTexture)if(At.length>0){Ft&&Qt&&e.texStorage2D(i.TEXTURE_2D,bt,_t,At[0].width,At[0].height);for(let st=0,St=At.length;st<St;st++)yt=At[st],Ft?k&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,yt.width,yt.height,gt,Tt,yt.data):e.texImage2D(i.TEXTURE_2D,st,_t,yt.width,yt.height,0,gt,Tt,yt.data);E.generateMipmaps=!1}else Ft?(Qt&&e.texStorage2D(i.TEXTURE_2D,bt,_t,j.width,j.height),k&&ft(E,j,gt,Tt)):e.texImage2D(i.TEXTURE_2D,0,_t,j.width,j.height,0,gt,Tt,j.data);else if(E.isCompressedTexture)if(E.isCompressedArrayTexture){Ft&&Qt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,bt,_t,At[0].width,At[0].height,j.depth);for(let st=0,St=At.length;st<St;st++)if(yt=At[st],E.format!==Mn)if(gt!==null)if(Ft){if(k)if(E.layerUpdates.size>0){let Et=Cd(yt.width,yt.height,E.format,E.type);for(let dt of E.layerUpdates){let Ut=yt.data.subarray(dt*Et/yt.data.BYTES_PER_ELEMENT,(dt+1)*Et/yt.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,dt,yt.width,yt.height,1,gt,Ut)}}else e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,0,yt.width,yt.height,j.depth,gt,yt.data)}else e.compressedTexImage3D(i.TEXTURE_2D_ARRAY,st,_t,yt.width,yt.height,j.depth,0,yt.data,0,0);else Rt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else Ft?k&&e.texSubImage3D(i.TEXTURE_2D_ARRAY,st,0,0,0,yt.width,yt.height,j.depth,gt,Tt,yt.data):e.texImage3D(i.TEXTURE_2D_ARRAY,st,_t,yt.width,yt.height,j.depth,0,gt,Tt,yt.data);E.layerUpdates.size>0&&E.clearLayerUpdates()}else{Ft&&Qt&&e.texStorage2D(i.TEXTURE_2D,bt,_t,At[0].width,At[0].height);for(let st=0,St=At.length;st<St;st++)yt=At[st],E.format!==Mn?gt!==null?Ft?k&&e.compressedTexSubImage2D(i.TEXTURE_2D,st,0,0,yt.width,yt.height,gt,yt.data):e.compressedTexImage2D(i.TEXTURE_2D,st,_t,yt.width,yt.height,0,yt.data):Rt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):Ft?k&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,yt.width,yt.height,gt,Tt,yt.data):e.texImage2D(i.TEXTURE_2D,st,_t,yt.width,yt.height,0,gt,Tt,yt.data)}else if(E.isDataArrayTexture)if(Ft){if(Qt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,bt,_t,j.width,j.height,j.depth),k)if(E.layerUpdates.size>0){let st=Cd(j.width,j.height,E.format,E.type);for(let St of E.layerUpdates){let Et=j.data.subarray(St*st/j.data.BYTES_PER_ELEMENT,(St+1)*st/j.data.BYTES_PER_ELEMENT);e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,St,j.width,j.height,1,gt,Tt,Et)}E.clearLayerUpdates()}else e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,j.width,j.height,j.depth,gt,Tt,j.data)}else e.texImage3D(i.TEXTURE_2D_ARRAY,0,_t,j.width,j.height,j.depth,0,gt,Tt,j.data);else if(E.isData3DTexture)Ft?(Qt&&e.texStorage3D(i.TEXTURE_3D,bt,_t,j.width,j.height,j.depth),k&&e.texSubImage3D(i.TEXTURE_3D,0,0,0,0,j.width,j.height,j.depth,gt,Tt,j.data)):e.texImage3D(i.TEXTURE_3D,0,_t,j.width,j.height,j.depth,0,gt,Tt,j.data);else if(E.isFramebufferTexture){if(Qt)if(Ft)e.texStorage2D(i.TEXTURE_2D,bt,_t,j.width,j.height);else{let st=j.width,St=j.height;for(let Et=0;Et<bt;Et++)e.texImage2D(i.TEXTURE_2D,Et,_t,st,St,0,gt,Tt,null),st>>=1,St>>=1}}else if(E.isHTMLTexture){if("texElementImage2D"in i){let st=i.canvas;if(st.hasAttribute("layoutsubtree")||st.setAttribute("layoutsubtree","true"),j.parentNode!==st){st.appendChild(j),u.add(E),st.onpaint=St=>{let Et=St.changedElements;for(let dt of u)Et.includes(dt.image)&&(dt.needsUpdate=!0)},st.requestPaint();return}if(i.texElementImage2D.length===3)i.texElementImage2D(i.TEXTURE_2D,i.RGBA8,j);else{let Et=i.RGBA,dt=i.RGBA,Ut=i.UNSIGNED_BYTE;i.texElementImage2D(i.TEXTURE_2D,0,Et,dt,Ut,j)}i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(At.length>0){if(Ft&&Qt){let st=rt(At[0]);e.texStorage2D(i.TEXTURE_2D,bt,_t,st.width,st.height)}for(let st=0,St=At.length;st<St;st++)yt=At[st],Ft?k&&e.texSubImage2D(i.TEXTURE_2D,st,0,0,gt,Tt,yt):e.texImage2D(i.TEXTURE_2D,st,_t,gt,Tt,yt);E.generateMipmaps=!1}else if(Ft){if(Qt){let st=rt(j);e.texStorage2D(i.TEXTURE_2D,bt,_t,st.width,st.height)}k&&e.texSubImage2D(i.TEXTURE_2D,0,0,0,gt,Tt,j)}else e.texImage2D(i.TEXTURE_2D,0,_t,gt,Tt,j);m(E)&&w(z),ht.__version=nt.version,E.onUpdate&&E.onUpdate(E)}R.__version=E.version}function te(R,E,F){if(E.image.length!==6)return;let z=ee(R,E),H=E.source;e.bindTexture(i.TEXTURE_CUBE_MAP,R.__webglTexture,i.TEXTURE0+F);let nt=n.get(H);if(H.version!==nt.__version||z===!0){e.activeTexture(i.TEXTURE0+F);let ht=me.getPrimaries(me.workingColorSpace),$=E.colorSpace===dn?null:me.getPrimaries(E.colorSpace),j=E.colorSpace===dn||ht===$?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,E.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,E.premultiplyAlpha),e.pixelStorei(i.UNPACK_ALIGNMENT,E.unpackAlignment),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,j);let gt=E.isCompressedTexture||E.image[0].isCompressedTexture,Tt=E.image[0]&&E.image[0].isDataTexture,_t=[];for(let dt=0;dt<6;dt++)!gt&&!Tt?_t[dt]=g(E.image[dt],!0,r.maxCubemapSize):_t[dt]=Tt?E.image[dt].image:E.image[dt],_t[dt]=X(E,_t[dt]);let yt=_t[0],At=s.convert(E.format,E.colorSpace),Ft=s.convert(E.type),Qt=_(E.internalFormat,At,Ft,E.normalized,E.colorSpace),k=E.isVideoTexture!==!0,bt=nt.__version===void 0||z===!0,st=H.dataReady,St=b(E,yt);ie(i.TEXTURE_CUBE_MAP,E);let Et;if(gt){k&&bt&&e.texStorage2D(i.TEXTURE_CUBE_MAP,St,Qt,yt.width,yt.height);for(let dt=0;dt<6;dt++){Et=_t[dt].mipmaps;for(let Ut=0;Ut<Et.length;Ut++){let Ht=Et[Ut];E.format!==Mn?At!==null?k?st&&e.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Ut,0,0,Ht.width,Ht.height,At,Ht.data):e.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Ut,Qt,Ht.width,Ht.height,0,Ht.data):Rt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):k?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Ut,0,0,Ht.width,Ht.height,At,Ft,Ht.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Ut,Qt,Ht.width,Ht.height,0,At,Ft,Ht.data)}}}else{if(Et=E.mipmaps,k&&bt){Et.length>0&&St++;let dt=rt(_t[0]);e.texStorage2D(i.TEXTURE_CUBE_MAP,St,Qt,dt.width,dt.height)}for(let dt=0;dt<6;dt++)if(Tt){k?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,0,0,_t[dt].width,_t[dt].height,At,Ft,_t[dt].data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,Qt,_t[dt].width,_t[dt].height,0,At,Ft,_t[dt].data);for(let Ut=0;Ut<Et.length;Ut++){let Me=Et[Ut].image[dt].image;k?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Ut+1,0,0,Me.width,Me.height,At,Ft,Me.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Ut+1,Qt,Me.width,Me.height,0,At,Ft,Me.data)}}else{k?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,0,0,At,Ft,_t[dt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,0,Qt,At,Ft,_t[dt]);for(let Ut=0;Ut<Et.length;Ut++){let Ht=Et[Ut];k?st&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Ut+1,0,0,At,Ft,Ht.image[dt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+dt,Ut+1,Qt,At,Ft,Ht.image[dt])}}}m(E)&&w(i.TEXTURE_CUBE_MAP),nt.__version=H.version,E.onUpdate&&E.onUpdate(E)}R.__version=E.version}function xt(R,E,F,z,H,nt){let ht=s.convert(F.format,F.colorSpace),$=s.convert(F.type),j=_(F.internalFormat,ht,$,F.normalized,F.colorSpace),gt=n.get(E),Tt=n.get(F);if(Tt.__renderTarget=E,!gt.__hasExternalTextures){let _t=Math.max(1,E.width>>nt),yt=Math.max(1,E.height>>nt);H===i.TEXTURE_3D||H===i.TEXTURE_2D_ARRAY?e.texImage3D(H,nt,j,_t,yt,E.depth,0,ht,$,null):e.texImage2D(H,nt,j,_t,yt,0,ht,$,null)}e.bindFramebuffer(i.FRAMEBUFFER,R),Y(E)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,z,H,Tt.__webglTexture,0,V(E)):(H===i.TEXTURE_2D||H>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&H<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,z,H,Tt.__webglTexture,nt),e.bindFramebuffer(i.FRAMEBUFFER,null)}function zt(R,E,F){if(i.bindRenderbuffer(i.RENDERBUFFER,R),E.depthBuffer){let z=E.depthTexture,H=z&&z.isDepthTexture?z.type:null,nt=x(E.stencilBuffer,H),ht=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;Y(E)?a.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,V(E),nt,E.width,E.height):F?i.renderbufferStorageMultisample(i.RENDERBUFFER,V(E),nt,E.width,E.height):i.renderbufferStorage(i.RENDERBUFFER,nt,E.width,E.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,ht,i.RENDERBUFFER,R)}else{let z=E.textures;for(let H=0;H<z.length;H++){let nt=z[H],ht=s.convert(nt.format,nt.colorSpace),$=s.convert(nt.type),j=_(nt.internalFormat,ht,$,nt.normalized,nt.colorSpace);Y(E)?a.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,V(E),j,E.width,E.height):F?i.renderbufferStorageMultisample(i.RENDERBUFFER,V(E),j,E.width,E.height):i.renderbufferStorage(i.RENDERBUFFER,j,E.width,E.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function he(R,E,F){let z=E.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(i.FRAMEBUFFER,R),!(E.depthTexture&&E.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let H=n.get(E.depthTexture);if(H.__renderTarget=E,(!H.__webglTexture||E.depthTexture.image.width!==E.width||E.depthTexture.image.height!==E.height)&&(E.depthTexture.image.width=E.width,E.depthTexture.image.height=E.height,E.depthTexture.needsUpdate=!0),z){if(H.__webglInit===void 0&&(H.__webglInit=!0,E.depthTexture.addEventListener("dispose",S)),H.__webglTexture===void 0){H.__webglTexture=i.createTexture(),e.bindTexture(i.TEXTURE_CUBE_MAP,H.__webglTexture),ie(i.TEXTURE_CUBE_MAP,E.depthTexture);let gt=s.convert(E.depthTexture.format),Tt=s.convert(E.depthTexture.type),_t;E.depthTexture.format===sr?_t=i.DEPTH_COMPONENT24:E.depthTexture.format===jr&&(_t=i.DEPTH24_STENCIL8);for(let yt=0;yt<6;yt++)i.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+yt,0,_t,E.width,E.height,0,gt,Tt,null)}}else tt(E.depthTexture,0);let nt=H.__webglTexture,ht=V(E),$=z?i.TEXTURE_CUBE_MAP_POSITIVE_X+F:i.TEXTURE_2D,j=E.depthTexture.format===jr?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(E.depthTexture.format===sr)Y(E)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,j,$,nt,0,ht):i.framebufferTexture2D(i.FRAMEBUFFER,j,$,nt,0);else if(E.depthTexture.format===jr)Y(E)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,j,$,nt,0,ht):i.framebufferTexture2D(i.FRAMEBUFFER,j,$,nt,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function ut(R){let E=n.get(R),F=R.isWebGLCubeRenderTarget===!0;if(E.__boundDepthTexture!==R.depthTexture){let z=R.depthTexture;if(E.__depthDisposeCallback&&E.__depthDisposeCallback(),z){let H=()=>{delete E.__boundDepthTexture,delete E.__depthDisposeCallback,z.removeEventListener("dispose",H)};z.addEventListener("dispose",H),E.__depthDisposeCallback=H}E.__boundDepthTexture=z}if(R.depthTexture&&!E.__autoAllocateDepthBuffer)if(F)for(let z=0;z<6;z++)he(E.__webglFramebuffer[z],R,z);else{let z=R.texture.mipmaps;z&&z.length>0?he(E.__webglFramebuffer[0],R,0):he(E.__webglFramebuffer,R,0)}else if(F){E.__webglDepthbuffer=[];for(let z=0;z<6;z++)if(e.bindFramebuffer(i.FRAMEBUFFER,E.__webglFramebuffer[z]),E.__webglDepthbuffer[z]===void 0)E.__webglDepthbuffer[z]=i.createRenderbuffer(),zt(E.__webglDepthbuffer[z],R,!1);else{let H=R.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,nt=E.__webglDepthbuffer[z];i.bindRenderbuffer(i.RENDERBUFFER,nt),i.framebufferRenderbuffer(i.FRAMEBUFFER,H,i.RENDERBUFFER,nt)}}else{let z=R.texture.mipmaps;if(z&&z.length>0?e.bindFramebuffer(i.FRAMEBUFFER,E.__webglFramebuffer[0]):e.bindFramebuffer(i.FRAMEBUFFER,E.__webglFramebuffer),E.__webglDepthbuffer===void 0)E.__webglDepthbuffer=i.createRenderbuffer(),zt(E.__webglDepthbuffer,R,!1);else{let H=R.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,nt=E.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,nt),i.framebufferRenderbuffer(i.FRAMEBUFFER,H,i.RENDERBUFFER,nt)}}e.bindFramebuffer(i.FRAMEBUFFER,null)}function pt(R,E,F){let z=n.get(R);E!==void 0&&xt(z.__webglFramebuffer,R,R.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),F!==void 0&&ut(R)}function vt(R){let E=R.texture,F=n.get(R),z=n.get(E);R.addEventListener("dispose",y);let H=R.textures,nt=R.isWebGLCubeRenderTarget===!0,ht=H.length>1;if(ht||(z.__webglTexture===void 0&&(z.__webglTexture=i.createTexture()),z.__version=E.version,o.memory.textures++),nt){F.__webglFramebuffer=[];for(let $=0;$<6;$++)if(E.mipmaps&&E.mipmaps.length>0){F.__webglFramebuffer[$]=[];for(let j=0;j<E.mipmaps.length;j++)F.__webglFramebuffer[$][j]=i.createFramebuffer()}else F.__webglFramebuffer[$]=i.createFramebuffer()}else{if(E.mipmaps&&E.mipmaps.length>0){F.__webglFramebuffer=[];for(let $=0;$<E.mipmaps.length;$++)F.__webglFramebuffer[$]=i.createFramebuffer()}else F.__webglFramebuffer=i.createFramebuffer();if(ht)for(let $=0,j=H.length;$<j;$++){let gt=n.get(H[$]);gt.__webglTexture===void 0&&(gt.__webglTexture=i.createTexture(),o.memory.textures++)}if(R.samples>0&&Y(R)===!1){F.__webglMultisampledFramebuffer=i.createFramebuffer(),F.__webglColorRenderbuffer=[],e.bindFramebuffer(i.FRAMEBUFFER,F.__webglMultisampledFramebuffer);for(let $=0;$<H.length;$++){let j=H[$];F.__webglColorRenderbuffer[$]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,F.__webglColorRenderbuffer[$]);let gt=s.convert(j.format,j.colorSpace),Tt=s.convert(j.type),_t=_(j.internalFormat,gt,Tt,j.normalized,j.colorSpace,R.isXRRenderTarget===!0),yt=V(R);i.renderbufferStorageMultisample(i.RENDERBUFFER,yt,_t,R.width,R.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+$,i.RENDERBUFFER,F.__webglColorRenderbuffer[$])}i.bindRenderbuffer(i.RENDERBUFFER,null),R.depthBuffer&&(F.__webglDepthRenderbuffer=i.createRenderbuffer(),zt(F.__webglDepthRenderbuffer,R,!0)),e.bindFramebuffer(i.FRAMEBUFFER,null)}}if(nt){e.bindTexture(i.TEXTURE_CUBE_MAP,z.__webglTexture),ie(i.TEXTURE_CUBE_MAP,E);for(let $=0;$<6;$++)if(E.mipmaps&&E.mipmaps.length>0)for(let j=0;j<E.mipmaps.length;j++)xt(F.__webglFramebuffer[$][j],R,E,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+$,j);else xt(F.__webglFramebuffer[$],R,E,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+$,0);m(E)&&w(i.TEXTURE_CUBE_MAP),e.unbindTexture()}else if(ht){for(let $=0,j=H.length;$<j;$++){let gt=H[$],Tt=n.get(gt),_t=i.TEXTURE_2D;(R.isWebGL3DRenderTarget||R.isWebGLArrayRenderTarget)&&(_t=R.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(_t,Tt.__webglTexture),ie(_t,gt),xt(F.__webglFramebuffer,R,gt,i.COLOR_ATTACHMENT0+$,_t,0),m(gt)&&w(_t)}e.unbindTexture()}else{let $=i.TEXTURE_2D;if((R.isWebGL3DRenderTarget||R.isWebGLArrayRenderTarget)&&($=R.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture($,z.__webglTexture),ie($,E),E.mipmaps&&E.mipmaps.length>0)for(let j=0;j<E.mipmaps.length;j++)xt(F.__webglFramebuffer[j],R,E,i.COLOR_ATTACHMENT0,$,j);else xt(F.__webglFramebuffer,R,E,i.COLOR_ATTACHMENT0,$,0);m(E)&&w($),e.unbindTexture()}R.depthBuffer&&ut(R)}function mt(R){let E=R.textures;for(let F=0,z=E.length;F<z;F++){let H=E[F];if(m(H)){let nt=M(R),ht=n.get(H).__webglTexture;e.bindTexture(nt,ht),w(nt),e.unbindTexture()}}}let Mt=[],Vt=[];function Wt(R){if(R.samples>0){if(Y(R)===!1){let E=R.textures,F=R.width,z=R.height,H=i.COLOR_BUFFER_BIT,nt=R.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ht=n.get(R),$=E.length>1;if($)for(let gt=0;gt<E.length;gt++)e.bindFramebuffer(i.FRAMEBUFFER,ht.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+gt,i.RENDERBUFFER,null),e.bindFramebuffer(i.FRAMEBUFFER,ht.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+gt,i.TEXTURE_2D,null,0);e.bindFramebuffer(i.READ_FRAMEBUFFER,ht.__webglMultisampledFramebuffer);let j=R.texture.mipmaps;j&&j.length>0?e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ht.__webglFramebuffer[0]):e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ht.__webglFramebuffer);for(let gt=0;gt<E.length;gt++){if(R.resolveDepthBuffer&&(R.depthBuffer&&(H|=i.DEPTH_BUFFER_BIT),R.stencilBuffer&&R.resolveStencilBuffer&&(H|=i.STENCIL_BUFFER_BIT)),$){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,ht.__webglColorRenderbuffer[gt]);let Tt=n.get(E[gt]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,Tt,0)}i.blitFramebuffer(0,0,F,z,0,0,F,z,H,i.NEAREST),l===!0&&(Mt.length=0,Vt.length=0,Mt.push(i.COLOR_ATTACHMENT0+gt),R.depthBuffer&&R.storeMultisampledDepthBuffer===!1&&(Mt.push(nt),Vt.push(nt),i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,Vt)),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,Mt))}if(e.bindFramebuffer(i.READ_FRAMEBUFFER,null),e.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),$)for(let gt=0;gt<E.length;gt++){e.bindFramebuffer(i.FRAMEBUFFER,ht.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+gt,i.RENDERBUFFER,ht.__webglColorRenderbuffer[gt]);let Tt=n.get(E[gt]).__webglTexture;e.bindFramebuffer(i.FRAMEBUFFER,ht.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+gt,i.TEXTURE_2D,Tt,0)}e.bindFramebuffer(i.DRAW_FRAMEBUFFER,ht.__webglMultisampledFramebuffer)}else if(R.depthBuffer&&R.storeMultisampledDepthBuffer===!1&&l){let E=R.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[E])}}}function V(R){return Math.min(r.maxSamples,R.samples)}function Y(R){let E=n.get(R);return R.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&E.__useRenderToTexture!==!1}function I(R){let E=o.render.frame;h.get(R)!==E&&(h.set(R,E),R.update())}function X(R,E){let F=R.colorSpace,z=R.format,H=R.type;return R.isCompressedTexture===!0||R.isVideoTexture===!0||F!==Gr&&F!==dn&&(me.getTransfer(F)===Te?(z!==Mn||H!==An)&&Rt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Kt("WebGLTextures: Unsupported texture color space:",F)),E}function rt(R){return typeof HTMLImageElement<"u"&&R instanceof HTMLImageElement?(c.width=R.naturalWidth||R.width,c.height=R.naturalHeight||R.height):typeof VideoFrame<"u"&&R instanceof VideoFrame?(c.width=R.displayWidth,c.height=R.displayHeight):(c.width=R.width,c.height=R.height),c}this.allocateTextureUnit=q,this.resetTextureUnits=U,this.getTextureUnits=D,this.setTextureUnits=O,this.setTexture2D=tt,this.setTexture2DArray=Z,this.setTexture3D=at,this.setTextureCube=lt,this.rebindTextures=pt,this.setupRenderTarget=vt,this.updateRenderTargetMipmap=mt,this.updateMultisampleRenderTarget=Wt,this.setupDepthRenderbuffer=ut,this.setupFrameBufferTexture=xt,this.useMultisampledRTT=Y,this.isReversedDepthBuffer=function(){return e.buffers.depth.getReversed()}}function w_(i,t){function e(n,r=dn){let s,o=me.getTransfer(r);if(n===An)return i.UNSIGNED_BYTE;if(n===Kc)return i.UNSIGNED_SHORT_4_4_4_4;if(n===Jc)return i.UNSIGNED_SHORT_5_5_5_1;if(n===bd)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===Sd)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===yd)return i.BYTE;if(n===Md)return i.SHORT;if(n===Mo)return i.UNSIGNED_SHORT;if(n===Zc)return i.INT;if(n===Di)return i.UNSIGNED_INT;if(n===yn)return i.FLOAT;if(n===ln)return i.HALF_FLOAT;if(n===wd)return i.ALPHA;if(n===Ed)return i.RGB;if(n===Mn)return i.RGBA;if(n===sr)return i.DEPTH_COMPONENT;if(n===jr)return i.DEPTH_STENCIL;if(n===jc)return i.RED;if(n===Za)return i.RED_INTEGER;if(n===Qr)return i.RG;if(n===Qc)return i.RG_INTEGER;if(n===th)return i.RGBA_INTEGER;if(n===Ka||n===Ja||n===ja||n===Qa)if(o===Te)if(s=t.get("WEBGL_compressed_texture_s3tc_srgb"),s!==null){if(n===Ka)return s.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Ja)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===ja)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Qa)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(s=t.get("WEBGL_compressed_texture_s3tc"),s!==null){if(n===Ka)return s.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Ja)return s.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===ja)return s.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Qa)return s.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===eh||n===nh||n===ih||n===rh)if(s=t.get("WEBGL_compressed_texture_pvrtc"),s!==null){if(n===eh)return s.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===nh)return s.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===ih)return s.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===rh)return s.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===sh||n===oh||n===ah||n===lh||n===ch||n===tl||n===hh)if(s=t.get("WEBGL_compressed_texture_etc"),s!==null){if(n===sh||n===oh)return o===Te?s.COMPRESSED_SRGB8_ETC2:s.COMPRESSED_RGB8_ETC2;if(n===ah)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:s.COMPRESSED_RGBA8_ETC2_EAC;if(n===lh)return s.COMPRESSED_R11_EAC;if(n===ch)return s.COMPRESSED_SIGNED_R11_EAC;if(n===tl)return s.COMPRESSED_RG11_EAC;if(n===hh)return s.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===uh||n===fh||n===dh||n===ph||n===mh||n===gh||n===xh||n===vh||n===_h||n===yh||n===Mh||n===bh||n===Sh||n===wh)if(s=t.get("WEBGL_compressed_texture_astc"),s!==null){if(n===uh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:s.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===fh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:s.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===dh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:s.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===ph)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:s.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===mh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:s.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===gh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:s.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===xh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:s.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===vh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:s.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===_h)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:s.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===yh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:s.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===Mh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:s.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===bh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:s.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===Sh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:s.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===wh)return o===Te?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:s.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Eh||n===Th||n===Ah)if(s=t.get("EXT_texture_compression_bptc"),s!==null){if(n===Eh)return o===Te?s.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:s.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===Th)return s.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Ah)return s.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===Rh||n===Ch||n===el||n===Ih)if(s=t.get("EXT_texture_compression_rgtc"),s!==null){if(n===Rh)return s.COMPRESSED_RED_RGTC1_EXT;if(n===Ch)return s.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===el)return s.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===Ih)return s.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===bo?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:e}}var tT=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,eT=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,M0=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let n=new ba(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=n}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,n=new Ae({vertexShader:tT,fragmentShader:eT,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new It(new Li(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},b0=class extends yi{constructor(t,e){super();let n=this,r=null,s=1,o=null,a="local-floor",l=1,c=null,h=null,u=null,f=null,d=null,p=null,v=typeof XRWebGLBinding<"u",g=new M0,m={},w=e.getContextAttributes(),M=null,_=null,x=[],b=[],S=new et,y=null,T=null,A=new on;A.viewport=new ye;let P=new on;P.viewport=new ye;let N=[A,P],U=new Vc,D=null,O=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(it){let ft=x[it];return ft===void 0&&(ft=new to,x[it]=ft),ft.getTargetRaySpace()},this.getControllerGrip=function(it){let ft=x[it];return ft===void 0&&(ft=new to,x[it]=ft),ft.getGripSpace()},this.getHand=function(it){let ft=x[it];return ft===void 0&&(ft=new to,x[it]=ft),ft.getHandSpace()};function q(it){let ft=b.indexOf(it.inputSource);if(ft===-1)return;let wt=x[ft];wt!==void 0&&(wt.update(it.inputSource,it.frame,c||o),wt.dispatchEvent({type:it.type,data:it.inputSource}))}function W(){r.removeEventListener("select",q),r.removeEventListener("selectstart",q),r.removeEventListener("selectend",q),r.removeEventListener("squeeze",q),r.removeEventListener("squeezestart",q),r.removeEventListener("squeezeend",q),r.removeEventListener("end",W),r.removeEventListener("inputsourceschange",tt);for(let it=0;it<x.length;it++){let ft=b[it];ft!==null&&(b[it]=null,x[it].disconnect(ft))}D=null,O=null,g.reset();for(let it in m)delete m[it];if(t.setRenderTarget(M),d=null,f=null,u=null,r=null,_=null,ee.stop(),n.isPresenting=!1,t.setPixelRatio(y),t.setSize(S.width,S.height,!1),T!==null){let it=T.camera;it.fov=T.fov,it.zoom=T.zoom,it.updateProjectionMatrix(),T=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(it){s=it,n.isPresenting===!0&&Rt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(it){a=it,n.isPresenting===!0&&Rt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(it){c=it},this.getBaseLayer=function(){return f!==null?f:d},this.getBinding=function(){return u===null&&v&&(u=new XRWebGLBinding(r,e)),u},this.getFrame=function(){return p},this.getSession=function(){return r},this.setSession=async function(it){if(r=it,r!==null){if(M=t.getRenderTarget(),r.addEventListener("select",q),r.addEventListener("selectstart",q),r.addEventListener("selectend",q),r.addEventListener("squeeze",q),r.addEventListener("squeezestart",q),r.addEventListener("squeezeend",q),r.addEventListener("end",W),r.addEventListener("inputsourceschange",tt),w.xrCompatible!==!0&&await e.makeXRCompatible(),y=t.getPixelRatio(),t.getSize(S),v&&"createProjectionLayer"in XRWebGLBinding.prototype){let wt=null,te=null,xt=null;w.depth&&(xt=w.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,wt=w.stencil?jr:sr,te=w.stencil?bo:Di);let zt={colorFormat:e.RGBA8,depthFormat:xt,scaleFactor:s};u=this.getBinding(),f=u.createProjectionLayer(zt),r.updateRenderState({layers:[f]}),t.setPixelRatio(1),t.setSize(f.textureWidth,f.textureHeight,!1),_=new ze(f.textureWidth,f.textureHeight,{format:Mn,type:An,depthTexture:new cr(f.textureWidth,f.textureHeight,te,void 0,void 0,void 0,void 0,void 0,void 0,wt),stencilBuffer:w.stencil,colorSpace:t.outputColorSpace,samples:w.antialias?4:0,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}else{let wt={antialias:w.antialias,alpha:!0,depth:w.depth,stencil:w.stencil,framebufferScaleFactor:s};d=new XRWebGLLayer(r,e,wt),r.updateRenderState({baseLayer:d}),t.setPixelRatio(1),t.setSize(d.framebufferWidth,d.framebufferHeight,!1),_=new ze(d.framebufferWidth,d.framebufferHeight,{format:Mn,type:An,colorSpace:t.outputColorSpace,stencilBuffer:w.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}_.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await r.requestReferenceSpace(a),ee.setContext(r),ee.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return g.getDepthTexture()};function tt(it){for(let ft=0;ft<it.removed.length;ft++){let wt=it.removed[ft],te=b.indexOf(wt);te>=0&&(b[te]=null,x[te].disconnect(wt))}for(let ft=0;ft<it.added.length;ft++){let wt=it.added[ft],te=b.indexOf(wt);if(te===-1){for(let zt=0;zt<x.length;zt++)if(zt>=b.length){b.push(wt),te=zt;break}else if(b[zt]===null){b[zt]=wt,te=zt;break}if(te===-1)break}let xt=x[te];xt&&xt.connect(wt)}}let Z=new L,at=new L;function lt(it,ft,wt){Z.setFromMatrixPosition(ft.matrixWorld),at.setFromMatrixPosition(wt.matrixWorld);let te=Z.distanceTo(at),xt=ft.projectionMatrix.elements,zt=wt.projectionMatrix.elements,he=xt[14]/(xt[10]-1),ut=xt[14]/(xt[10]+1),pt=(xt[9]+1)/xt[5],vt=(xt[9]-1)/xt[5],mt=(xt[8]-1)/xt[0],Mt=(zt[8]+1)/zt[0],Vt=he*mt,Wt=he*Mt,V=te/(-mt+Mt),Y=V*-mt;if(ft.matrixWorld.decompose(it.position,it.quaternion,it.scale),it.translateX(Y),it.translateZ(V),it.matrixWorld.compose(it.position,it.quaternion,it.scale),it.matrixWorldInverse.copy(it.matrixWorld).invert(),xt[10]===-1)it.projectionMatrix.copy(ft.projectionMatrix),it.projectionMatrixInverse.copy(ft.projectionMatrixInverse);else{let I=he+V,X=ut+V,rt=Vt-Y,R=Wt+(te-Y),E=pt*ut/X*I,F=vt*ut/X*I;it.projectionMatrix.makePerspective(rt,R,E,F,I,X),it.projectionMatrixInverse.copy(it.projectionMatrix).invert()}}function Bt(it,ft){ft===null?it.matrixWorld.copy(it.matrix):it.matrixWorld.multiplyMatrices(ft.matrixWorld,it.matrix),it.matrixWorldInverse.copy(it.matrixWorld).invert()}this.updateCamera=function(it){if(r===null)return;let ft=it.near,wt=it.far;g.texture!==null&&(g.depthNear>0&&(ft=g.depthNear),g.depthFar>0&&(wt=g.depthFar)),U.near=P.near=A.near=ft,U.far=P.far=A.far=wt,(D!==U.near||O!==U.far)&&(r.updateRenderState({depthNear:U.near,depthFar:U.far}),D=U.near,O=U.far),U.layers.mask=it.layers.mask|6,A.layers.mask=U.layers.mask&-5,P.layers.mask=U.layers.mask&-3;let te=it.parent,xt=U.cameras;Bt(U,te);for(let zt=0;zt<xt.length;zt++)Bt(xt[zt],te);xt.length===2?lt(U,A,P):U.projectionMatrix.copy(A.projectionMatrix),T===null&&it.isPerspectiveCamera&&(T={camera:it,fov:it.fov,zoom:it.zoom}),Ct(it,U,te)};function Ct(it,ft,wt){wt===null?it.matrix.copy(ft.matrixWorld):(it.matrix.copy(wt.matrixWorld),it.matrix.invert(),it.matrix.multiply(ft.matrixWorld)),it.matrix.decompose(it.position,it.quaternion,it.scale),it.updateMatrixWorld(!0),it.projectionMatrix.copy(ft.projectionMatrix),it.projectionMatrixInverse.copy(ft.projectionMatrixInverse),it.isPerspectiveCamera&&(it.fov=Js*2*Math.atan(1/it.projectionMatrix.elements[5]),it.zoom=1)}this.getCamera=function(){return U},this.getFoveation=function(){if(!(f===null&&d===null))return l},this.setFoveation=function(it){l=it,f!==null&&(f.fixedFoveation=it),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=it)},this.hasDepthSensing=function(){return g.texture!==null},this.getDepthSensingMesh=function(){return g.getMesh(U)},this.getCameraTexture=function(it){return m[it]};let ae=null;function ie(it,ft){if(h=ft.getViewerPose(c||o),p=ft,h!==null){let wt=h.views;d!==null&&(t.setRenderTargetFramebuffer(_,d.framebuffer),t.setRenderTarget(_));let te=!1;wt.length!==U.cameras.length&&(U.cameras.length=0,te=!0);for(let ut=0;ut<wt.length;ut++){let pt=wt[ut],vt=null;if(d!==null)vt=d.getViewport(pt);else{let Mt=u.getViewSubImage(f,pt);vt=Mt.viewport,ut===0&&(t.setRenderTargetTextures(_,Mt.colorTexture,Mt.depthStencilTexture),t.setRenderTarget(_))}let mt=N[ut];mt===void 0&&(mt=new on,mt.layers.enable(ut),mt.viewport=new ye,N[ut]=mt),mt.matrix.fromArray(pt.transform.matrix),mt.matrix.decompose(mt.position,mt.quaternion,mt.scale),mt.projectionMatrix.fromArray(pt.projectionMatrix),mt.projectionMatrixInverse.copy(mt.projectionMatrix).invert(),mt.viewport.set(vt.x,vt.y,vt.width,vt.height),ut===0&&(U.matrix.copy(mt.matrix),U.matrix.decompose(U.position,U.quaternion,U.scale)),te===!0&&U.cameras.push(mt)}let xt=r.enabledFeatures;if(xt&&xt.includes("depth-sensing")&&r.depthUsage=="gpu-optimized"&&v){u=n.getBinding();let ut=u.getDepthInformation(wt[0]);ut&&ut.isValid&&ut.texture&&g.init(ut,r.renderState)}if(xt&&xt.includes("camera-access")&&v){t.state.unbindTexture(),u=n.getBinding();for(let ut=0;ut<wt.length;ut++){let pt=wt[ut].camera;if(pt){let vt=m[pt];vt||(vt=new ba,m[pt]=vt);let mt=u.getCameraImage(pt);vt.sourceTexture=mt}}}}for(let wt=0;wt<x.length;wt++){let te=b[wt],xt=x[wt];te!==null&&xt!==void 0&&xt.update(te,ft,c||o)}ae&&ae(it,ft),ft.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:ft}),p=null}let ee=new v_;ee.setAnimationLoop(ie),this.setAnimationLoop=function(it){ae=it},this.dispose=function(){}}},nT=new Gt,E_=new re;E_.set(-1,0,0,0,1,0,0,0,1);function iT(i,t){function e(g,m){g.matrixAutoUpdate===!0&&g.updateMatrix(),m.value.copy(g.matrix)}function n(g,m){m.color.getRGB(g.fogColor.value,Qm(i)),m.isFog?(g.fogNear.value=m.near,g.fogFar.value=m.far):m.isFogExp2&&(g.fogDensity.value=m.density)}function r(g,m,w,M,_){m.isNodeMaterial?m.uniformsNeedUpdate=!1:m.isMeshBasicMaterial?s(g,m):m.isMeshLambertMaterial?(s(g,m),m.envMap&&(g.envMapIntensity.value=m.envMapIntensity)):m.isMeshToonMaterial?(s(g,m),u(g,m)):m.isMeshPhongMaterial?(s(g,m),h(g,m),m.envMap&&(g.envMapIntensity.value=m.envMapIntensity)):m.isMeshStandardMaterial?(s(g,m),f(g,m),m.isMeshPhysicalMaterial&&d(g,m,_)):m.isMeshMatcapMaterial?(s(g,m),p(g,m)):m.isMeshDepthMaterial?s(g,m):m.isMeshDistanceMaterial?(s(g,m),v(g,m)):m.isMeshNormalMaterial?s(g,m):m.isLineBasicMaterial?(o(g,m),m.isLineDashedMaterial&&a(g,m)):m.isPointsMaterial?l(g,m,w,M):m.isSpriteMaterial?c(g,m):m.isShadowMaterial?(g.color.value.copy(m.color),g.opacity.value=m.opacity):m.isShaderMaterial&&(m.uniformsNeedUpdate=!1)}function s(g,m){g.opacity.value=m.opacity,m.color&&g.diffuse.value.copy(m.color),m.emissive&&g.emissive.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity),m.map&&(g.map.value=m.map,e(m.map,g.mapTransform)),m.alphaMap&&(g.alphaMap.value=m.alphaMap,e(m.alphaMap,g.alphaMapTransform)),m.bumpMap&&(g.bumpMap.value=m.bumpMap,e(m.bumpMap,g.bumpMapTransform),g.bumpScale.value=m.bumpScale,m.side===Tn&&(g.bumpScale.value*=-1)),m.normalMap&&(g.normalMap.value=m.normalMap,e(m.normalMap,g.normalMapTransform),g.normalScale.value.copy(m.normalScale),m.side===Tn&&g.normalScale.value.negate()),m.displacementMap&&(g.displacementMap.value=m.displacementMap,e(m.displacementMap,g.displacementMapTransform),g.displacementScale.value=m.displacementScale,g.displacementBias.value=m.displacementBias),m.emissiveMap&&(g.emissiveMap.value=m.emissiveMap,e(m.emissiveMap,g.emissiveMapTransform)),m.specularMap&&(g.specularMap.value=m.specularMap,e(m.specularMap,g.specularMapTransform)),m.alphaTest>0&&(g.alphaTest.value=m.alphaTest);let w=t.get(m),M=w.envMap,_=w.envMapRotation;M&&(g.envMap.value=M,g.envMapRotation.value.setFromMatrix4(nT.makeRotationFromEuler(_)).transpose(),M.isCubeTexture&&M.isRenderTargetTexture===!1&&g.envMapRotation.value.premultiply(E_),g.reflectivity.value=m.reflectivity,g.ior.value=m.ior,g.refractionRatio.value=m.refractionRatio),m.lightMap&&(g.lightMap.value=m.lightMap,g.lightMapIntensity.value=m.lightMapIntensity,e(m.lightMap,g.lightMapTransform)),m.aoMap&&(g.aoMap.value=m.aoMap,g.aoMapIntensity.value=m.aoMapIntensity,e(m.aoMap,g.aoMapTransform))}function o(g,m){g.diffuse.value.copy(m.color),g.opacity.value=m.opacity,m.map&&(g.map.value=m.map,e(m.map,g.mapTransform))}function a(g,m){g.dashSize.value=m.dashSize,g.totalSize.value=m.dashSize+m.gapSize,g.scale.value=m.scale}function l(g,m,w,M){g.diffuse.value.copy(m.color),g.opacity.value=m.opacity,g.size.value=m.size*w,g.scale.value=M*.5,m.map&&(g.map.value=m.map,e(m.map,g.uvTransform)),m.alphaMap&&(g.alphaMap.value=m.alphaMap,e(m.alphaMap,g.alphaMapTransform)),m.alphaTest>0&&(g.alphaTest.value=m.alphaTest)}function c(g,m){g.diffuse.value.copy(m.color),g.opacity.value=m.opacity,g.rotation.value=m.rotation,m.map&&(g.map.value=m.map,e(m.map,g.mapTransform)),m.alphaMap&&(g.alphaMap.value=m.alphaMap,e(m.alphaMap,g.alphaMapTransform)),m.alphaTest>0&&(g.alphaTest.value=m.alphaTest)}function h(g,m){g.specular.value.copy(m.specular),g.shininess.value=Math.max(m.shininess,1e-4)}function u(g,m){m.gradientMap&&(g.gradientMap.value=m.gradientMap)}function f(g,m){g.metalness.value=m.metalness,m.metalnessMap&&(g.metalnessMap.value=m.metalnessMap,e(m.metalnessMap,g.metalnessMapTransform)),g.roughness.value=m.roughness,m.roughnessMap&&(g.roughnessMap.value=m.roughnessMap,e(m.roughnessMap,g.roughnessMapTransform)),m.envMap&&(g.envMapIntensity.value=m.envMapIntensity)}function d(g,m,w){g.ior.value=m.ior,m.sheen>0&&(g.sheenColor.value.copy(m.sheenColor).multiplyScalar(m.sheen),g.sheenRoughness.value=m.sheenRoughness,m.sheenColorMap&&(g.sheenColorMap.value=m.sheenColorMap,e(m.sheenColorMap,g.sheenColorMapTransform)),m.sheenRoughnessMap&&(g.sheenRoughnessMap.value=m.sheenRoughnessMap,e(m.sheenRoughnessMap,g.sheenRoughnessMapTransform))),m.clearcoat>0&&(g.clearcoat.value=m.clearcoat,g.clearcoatRoughness.value=m.clearcoatRoughness,m.clearcoatMap&&(g.clearcoatMap.value=m.clearcoatMap,e(m.clearcoatMap,g.clearcoatMapTransform)),m.clearcoatRoughnessMap&&(g.clearcoatRoughnessMap.value=m.clearcoatRoughnessMap,e(m.clearcoatRoughnessMap,g.clearcoatRoughnessMapTransform)),m.clearcoatNormalMap&&(g.clearcoatNormalMap.value=m.clearcoatNormalMap,e(m.clearcoatNormalMap,g.clearcoatNormalMapTransform),g.clearcoatNormalScale.value.copy(m.clearcoatNormalScale),m.side===Tn&&g.clearcoatNormalScale.value.negate())),m.dispersion>0&&(g.dispersion.value=m.dispersion),m.retroreflectivity>0&&(g.retroreflectivity.value=m.retroreflectivity),m.iridescence>0&&(g.iridescence.value=m.iridescence,g.iridescenceIOR.value=m.iridescenceIOR,g.iridescenceThicknessMinimum.value=m.iridescenceThicknessRange[0],g.iridescenceThicknessMaximum.value=m.iridescenceThicknessRange[1],m.iridescenceMap&&(g.iridescenceMap.value=m.iridescenceMap,e(m.iridescenceMap,g.iridescenceMapTransform)),m.iridescenceThicknessMap&&(g.iridescenceThicknessMap.value=m.iridescenceThicknessMap,e(m.iridescenceThicknessMap,g.iridescenceThicknessMapTransform))),m.transmission>0&&(g.transmission.value=m.transmission,g.transmissionSamplerMap.value=w.texture,g.transmissionSamplerSize.value.set(w.width,w.height),m.transmissionMap&&(g.transmissionMap.value=m.transmissionMap,e(m.transmissionMap,g.transmissionMapTransform)),g.thickness.value=m.thickness,m.thicknessMap&&(g.thicknessMap.value=m.thicknessMap,e(m.thicknessMap,g.thicknessMapTransform)),g.attenuationDistance.value=m.attenuationDistance,g.attenuationColor.value.copy(m.attenuationColor)),m.anisotropy>0&&(g.anisotropyVector.value.set(m.anisotropy*Math.cos(m.anisotropyRotation),m.anisotropy*Math.sin(m.anisotropyRotation)),m.anisotropyMap&&(g.anisotropyMap.value=m.anisotropyMap,e(m.anisotropyMap,g.anisotropyMapTransform))),g.specularIntensity.value=m.specularIntensity,g.specularColor.value.copy(m.specularColor),m.specularColorMap&&(g.specularColorMap.value=m.specularColorMap,e(m.specularColorMap,g.specularColorMapTransform)),m.specularIntensityMap&&(g.specularIntensityMap.value=m.specularIntensityMap,e(m.specularIntensityMap,g.specularIntensityMapTransform))}function p(g,m){m.matcap&&(g.matcap.value=m.matcap)}function v(g,m){let w=t.get(m).light;g.referencePosition.value.setFromMatrixPosition(w.matrixWorld),g.nearDistance.value=w.shadow.camera.near,g.farDistance.value=w.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:r}}function rT(i,t,e,n){let r={},s={},o=[],a=i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);function l(_,x){let b=x.program;n.uniformBlockBinding(_,b)}function c(_,x){let b=r[_.id];b===void 0&&(g(_),b=h(_),r[_.id]=b,_.addEventListener("dispose",w));let S=x.program;n.updateUBOMapping(_,S);let y=t.render.frame;s[_.id]!==y&&(f(_),s[_.id]=y)}function h(_){let x=u();_.__bindingPointIndex=x;let b=i.createBuffer(),S=_.__size,y=_.usage;return i.bindBuffer(i.UNIFORM_BUFFER,b),i.bufferData(i.UNIFORM_BUFFER,S,y),i.bindBuffer(i.UNIFORM_BUFFER,null),i.bindBufferBase(i.UNIFORM_BUFFER,x,b),b}function u(){for(let _=0;_<a;_++)if(o.indexOf(_)===-1)return o.push(_),_;return Kt("WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function f(_){let x=r[_.id],b=_.uniforms,S=_.__cache;i.bindBuffer(i.UNIFORM_BUFFER,x);for(let y=0,T=b.length;y<T;y++){let A=b[y];if(Array.isArray(A))for(let P=0,N=A.length;P<N;P++)d(A[P],y,P,S);else d(A,y,0,S)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function d(_,x,b,S){if(v(_,x,b,S)===!0){let y=_.__offset,T=_.value;if(Array.isArray(T)){let A=0;for(let P=0;P<T.length;P++){let N=T[P],U=m(N);p(N,_.__data,A),typeof N!="number"&&typeof N!="boolean"&&!N.isMatrix3&&!ArrayBuffer.isView(N)&&(A+=U.storage/Float32Array.BYTES_PER_ELEMENT)}}else p(T,_.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,y,_.__data)}}function p(_,x,b){typeof _=="number"||typeof _=="boolean"?x[0]=_:_.isMatrix3?(x[0]=_.elements[0],x[1]=_.elements[1],x[2]=_.elements[2],x[3]=0,x[4]=_.elements[3],x[5]=_.elements[4],x[6]=_.elements[5],x[7]=0,x[8]=_.elements[6],x[9]=_.elements[7],x[10]=_.elements[8],x[11]=0):ArrayBuffer.isView(_)?x.set(new _.constructor(_.buffer,_.byteOffset,x.length)):_.toArray(x,b)}function v(_,x,b,S){let y=_.value,T=x+"_"+b;if(S[T]===void 0)return typeof y=="number"||typeof y=="boolean"?S[T]=y:ArrayBuffer.isView(y)?S[T]=y.slice():S[T]=y.clone(),!0;{let A=S[T];if(typeof y=="number"||typeof y=="boolean"){if(A!==y)return S[T]=y,!0}else{if(ArrayBuffer.isView(y))return!0;if(A.equals(y)===!1)return A.copy(y),!0}}return!1}function g(_){let x=_.uniforms,b=0,S=16;for(let T=0,A=x.length;T<A;T++){let P=Array.isArray(x[T])?x[T]:[x[T]];for(let N=0,U=P.length;N<U;N++){let D=P[N],O=Array.isArray(D.value)?D.value:[D.value];for(let q=0,W=O.length;q<W;q++){let tt=O[q],Z=m(tt),at=b%S,lt=at%Z.boundary,Bt=at+lt;b+=lt,Bt!==0&&S-Bt<Z.storage&&(b+=S-Bt),D.__data=new Float32Array(Z.storage/Float32Array.BYTES_PER_ELEMENT),D.__offset=b,b+=Z.storage}}}let y=b%S;return y>0&&(b+=S-y),_.__size=b,_.__cache={},this}function m(_){let x={boundary:0,storage:0};return typeof _=="number"||typeof _=="boolean"?(x.boundary=4,x.storage=4):_.isVector2?(x.boundary=8,x.storage=8):_.isVector3||_.isColor?(x.boundary=16,x.storage=12):_.isVector4?(x.boundary=16,x.storage=16):_.isMatrix3?(x.boundary=48,x.storage=48):_.isMatrix4?(x.boundary=64,x.storage=64):_.isTexture?Rt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(_)?(x.boundary=16,x.storage=_.byteLength):Rt("WebGLRenderer: Unsupported uniform value type.",_),x}function w(_){let x=_.target;x.removeEventListener("dispose",w);let b=o.indexOf(x.__bindingPointIndex);o.splice(b,1),i.deleteBuffer(r[x.id]),delete r[x.id],delete s[x.id]}function M(){for(let _ in r)i.deleteBuffer(r[_]);o=[],r={},s={}}return{bind:l,update:c,dispose:M}}var sT=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Cr=null;function oT(){return Cr===null&&(Cr=new Un(sT,16,16,Qr,ln),Cr.name="DFG_LUT",Cr.minFilter=be,Cr.magFilter=be,Cr.wrapS=li,Cr.wrapT=li,Cr.generateMipmaps=!1,Cr.needsUpdate=!0),Cr}var zh=class{constructor(t={}){let{canvas:e=Km(),context:n=null,depth:r=!0,stencil:s=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:f=!1,outputBufferType:d=An}=t;this.isWebGLRenderer=!0;let p;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=n.getContextAttributes().alpha}else p=o;let v=d,g=new Set([th,Qc,Za]),m=new Set([An,Di,Mo,bo,Kc,Jc]),w=new Uint32Array(4),M=new Int32Array(4),_=new L,x=null,b=null,S=[],y=[],T=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Xi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let A=this,P=!1,N=null,U=null,D=null,O=null;this._outputColorSpace=Pe;let q=0,W=0,tt=null,Z=-1,at=null,lt=new ye,Bt=new ye,Ct=null,ae=new ot(0),ie=0,ee=e.width,it=e.height,ft=1,wt=null,te=null,xt=new ye(0,0,ee,it),zt=new ye(0,0,ee,it),he=!1,ut=new Sr,pt=!1,vt=!1,mt=new Gt,Mt=new L,Vt=new ye,Wt={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},V=!1;function Y(){return tt===null?ft:1}let I=n;function X(C,G){return e.getContext(C,G)}let rt,R,E,F,z,H,nt,ht,$,j,gt,Tt,_t,yt,At,Ft,Qt,k,bt,st,St,Et,dt;try{let C={alpha:!0,depth:r,stencil:s,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"186"}`),e.addEventListener("webglcontextlost",Me,!1),e.addEventListener("webglcontextrestored",de,!1),e.addEventListener("webglcontextcreationerror",Fn,!1),I===null){let G="webgl2";if(I=X(G,C),I===null)throw X(G)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Ut()}catch(C){throw e.removeEventListener("webglcontextlost",Me,!1),e.removeEventListener("webglcontextrestored",de,!1),e.removeEventListener("webglcontextcreationerror",Fn,!1),Kt("WebGLRenderer: "+C.message),C}function Ut(){rt=new pw(I),rt.init(),St=new w_(I,rt),R=new rw(I,rt,t,St),E=new jE(I,rt),R.reversedDepthBuffer&&f&&E.buffers.depth.setReversed(!0),U=I.createFramebuffer(),D=I.createFramebuffer(),O=I.createFramebuffer(),F=new xw(I),z=new OE,H=new QE(I,rt,E,z,R,St,F),nt=new dw(A),ht=new _b(I),Et=new nw(I,ht),$=new mw(I,ht,F,Et),j=new _w(I,$,ht,Et,F),k=new vw(I,R,H),At=new sw(z),gt=new BE(A,nt,rt,R,Et,At),Tt=new iT(A,z),_t=new kE,yt=new qE(rt),Qt=new ew(A,nt,E,j,p,l),Ft=new JE(A,j,R),dt=new rT(I,F,R,E),bt=new iw(I,rt,F),st=new gw(I,rt,F),F.programs=gt.programs,A.capabilities=R,A.extensions=rt,A.properties=z,A.renderLists=_t,A.shadowMap=Ft,A.state=E,A.info=F}v!==An&&(T=new Mw(v,e.width,e.height,a,r,s));let Ht=new b0(A,I);this.xr=Ht,this.getContext=function(){return I},this.getContextAttributes=function(){return I.getContextAttributes()},this.forceContextLoss=function(){let C=rt.get("WEBGL_lose_context");C&&C.loseContext()},this.forceContextRestore=function(){let C=rt.get("WEBGL_lose_context");C&&C.restoreContext()},this.getPixelRatio=function(){return ft},this.setPixelRatio=function(C){C!==void 0&&(ft=C,this.setSize(ee,it,!1))},this.getSize=function(C){return C.set(ee,it)},this.setSize=function(C,G,Q=!0){if(Ht.isPresenting){Rt("WebGLRenderer: Can't change size while VR device is presenting.");return}ee=C,it=G,e.width=Math.floor(C*ft),e.height=Math.floor(G*ft),Q===!0&&(e.style.width=C+"px",e.style.height=G+"px"),T!==null&&T.setSize(e.width,e.height),this.setViewport(0,0,C,G)},this.getDrawingBufferSize=function(C){return C.set(ee*ft,it*ft).floor()},this.setDrawingBufferSize=function(C,G,Q){ee=C,it=G,ft=Q,e.width=Math.floor(C*Q),e.height=Math.floor(G*Q),this.setViewport(0,0,C,G)},this.setEffects=function(C){if(v===An){Kt("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(C){for(let G=0;G<C.length;G++)if(C[G].isOutputPass===!0){Rt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}T.setEffects(C||[])},this.getCurrentViewport=function(C){return C.copy(lt)},this.getViewport=function(C){return C.copy(xt)},this.setViewport=function(C,G,Q,K){C.isVector4?xt.set(C.x,C.y,C.z,C.w):xt.set(C,G,Q,K),E.viewport(lt.copy(xt).multiplyScalar(ft).round())},this.getScissor=function(C){return C.copy(zt)},this.setScissor=function(C,G,Q,K){C.isVector4?zt.set(C.x,C.y,C.z,C.w):zt.set(C,G,Q,K),E.scissor(Bt.copy(zt).multiplyScalar(ft).round())},this.getScissorTest=function(){return he},this.setScissorTest=function(C){E.setScissorTest(he=C)},this.setOpaqueSort=function(C){wt=C},this.setTransparentSort=function(C){te=C},this.getClearColor=function(C){return C.copy(Qt.getClearColor())},this.setClearColor=function(){Qt.setClearColor(...arguments)},this.getClearAlpha=function(){return Qt.getClearAlpha()},this.setClearAlpha=function(){Qt.setClearAlpha(...arguments)},this.clear=function(C=!0,G=!0,Q=!0){let K=0;if(C){let J=!1;if(tt!==null){let Nt=tt.texture.format;J=g.has(Nt)}if(J){let Nt=tt.texture.type,kt=m.has(Nt),Dt=Qt.getClearColor(),Xt=Qt.getClearAlpha(),Jt=Dt.r,pe=Dt.g,ve=Dt.b;kt?(w[0]=Jt,w[1]=pe,w[2]=ve,w[3]=Xt,I.clearBufferuiv(I.COLOR,0,w)):(M[0]=Jt,M[1]=pe,M[2]=ve,M[3]=Xt,I.clearBufferiv(I.COLOR,0,M))}else K|=I.COLOR_BUFFER_BIT}G&&(K|=I.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),Q&&(K|=I.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),K!==0&&I.clear(K)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(C){C.setRenderer(this),N=C},this.dispose=function(){e.removeEventListener("webglcontextlost",Me,!1),e.removeEventListener("webglcontextrestored",de,!1),e.removeEventListener("webglcontextcreationerror",Fn,!1),Qt.dispose(),_t.dispose(),yt.dispose(),z.dispose(),nt.dispose(),j.dispose(),Et.dispose(),dt.dispose(),gt.dispose(),Ht.dispose(),Ht.removeEventListener("sessionstart",pu),Ht.removeEventListener("sessionend",Tg),Us.stop()};function Me(C){C.preventDefault(),da("WebGLRenderer: Context Lost."),P=!0}function de(){da("WebGLRenderer: Context Restored."),P=!1;let C=F.autoReset,G=Ft.enabled,Q=Ft.autoUpdate,K=Ft.needsUpdate,J=Ft.type;Ut(),F.autoReset=C,Ft.enabled=G,Ft.autoUpdate=Q,Ft.needsUpdate=K,Ft.type=J}function Fn(C){Kt("WebGLRenderer: A WebGL context could not be created. Reason: ",C.statusMessage)}function ri(C){let G=C.target;G.removeEventListener("dispose",ri),Uo(G)}function Uo(C){ji(C),z.remove(C)}function ji(C){let G=z.get(C).programs;G!==void 0&&(G.forEach(function(Q){gt.releaseProgram(Q)}),C.isShaderMaterial&&gt.releaseShaderCache(C))}this.renderBufferDirect=function(C,G,Q,K,J,Nt){G===null&&(G=Wt);let kt=J.isMesh&&J.matrixWorld.determinantAffine()<0,Dt=vy(C,G,Q,K,J);E.setMaterial(K,kt);let Xt=Q.index,Jt=1;if(K.wireframe===!0){if(Xt=$.getWireframeAttribute(Q),Xt===void 0)return;Jt=2}let pe=Q.drawRange,ve=Q.attributes.position,qt=pe.start*Jt,Ne=(pe.start+pe.count)*Jt;Nt!==null&&(qt=Math.max(qt,Nt.start*Jt),Ne=Math.min(Ne,(Nt.start+Nt.count)*Jt)),Xt!==null?(qt=Math.max(qt,0),Ne=Math.min(Ne,Xt.count)):ve!=null&&(qt=Math.max(qt,0),Ne=Math.min(Ne,ve.count));let gn=Ne-qt;if(gn<0||gn===1/0)return;Et.setup(J,K,Dt,Q,Xt);let Ze,We=bt;if(Xt!==null&&(Ze=ht.get(Xt),We=st,We.setIndex(Ze)),J.isMesh)K.wireframe===!0?(E.setLineWidth(K.wireframeLinewidth*Y()),We.setMode(I.LINES)):We.setMode(I.TRIANGLES);else if(J.isLine){let Wn=K.linewidth;Wn===void 0&&(Wn=1),E.setLineWidth(Wn*Y()),J.isLineSegments?We.setMode(I.LINES):J.isLineLoop?We.setMode(I.LINE_LOOP):We.setMode(I.LINE_STRIP)}else J.isPoints?We.setMode(I.POINTS):J.isSprite&&We.setMode(I.TRIANGLES);if(J.isBatchedMesh)if(rt.get("WEBGL_multi_draw"))We.renderMultiDraw(J._multiDrawStarts,J._multiDrawCounts,J._multiDrawCount);else{let Wn=J._multiDrawStarts,Ot=J._multiDrawCounts,si=J._multiDrawCount,Ee=Xt?ht.get(Xt).bytesPerElement:1,Oi=z.get(K).currentProgram.getUniforms();for(let yr=0;yr<si;yr++)Oi.setValue(I,"_gl_DrawID",yr),We.render(Wn[yr]/Ee,Ot[yr])}else if(J.isInstancedMesh)We.renderInstances(qt,gn,J.count);else if(Q.isInstancedBufferGeometry){let Wn=Q._maxInstanceCount!==void 0?Q._maxInstanceCount:1/0,Ot=Math.min(Q.instanceCount,Wn);We.renderInstances(qt,gn,Ot)}else We.render(qt,gn)};function Bi(C,G,Q,K){N!==null&&C.isNodeMaterial&&N.setObject(K,C),pt===!0&&At.setState(C,Q,!1),C.transparent===!0&&C.side===On&&C.forceSinglePass===!1?(C.side=Tn,C.needsUpdate=!0,gu(C,G,K),C.side=Kr,C.needsUpdate=!0,gu(C,G,K),C.side=On):gu(C,G,K)}this.compile=function(C,G,Q=null){Q===null&&(Q=C),N!==null&&N.renderStart(C,G,Q),b=yt.get(Q),b.init(G),y.push(b),Q.traverseVisible(function(J){J.isLight&&J.layers.test(G.layers)&&(b.pushLight(J),J.castShadow&&b.pushShadow(J))}),C!==Q&&C.traverseVisible(function(J){J.isLight&&J.layers.test(G.layers)&&(b.pushLight(J),J.castShadow&&b.pushShadow(J))}),b.setupLights(),N!==null&&N.updateLights(b.state.lightsArray),vt=this.localClippingEnabled,pt=At.init(this.clippingPlanes,vt),pt===!0&&At.setGlobalState(this.clippingPlanes,G),N!==null&&Ft.render(b.state.shadowsArray,Q,G);let K=new Set;return C.traverse(function(J){if(!(J.isMesh||J.isPoints||J.isLine||J.isSprite))return;let Nt=J.material;if(Nt)if(Array.isArray(Nt))for(let kt=0;kt<Nt.length;kt++){let Dt=Nt[kt];Bi(Dt,Q,G,J),K.add(Dt)}else Bi(Nt,Q,G,J),K.add(Nt)}),b=y.pop(),N!==null&&N.renderEnd(),K},this.compileAsync=function(C,G,Q=null){let K=this.compile(C,G,Q);return new Promise(J=>{function Nt(){if(K.forEach(function(kt){let Xt=z.get(kt).currentProgram;(Xt===void 0||Xt.isReady())&&K.delete(kt)}),K.size===0){J(C);return}setTimeout(Nt,10)}rt.get("KHR_parallel_shader_compile")!==null?Nt():setTimeout(Nt,10)})};let Bo=null;function Eg(C){Bo&&Bo(C)}function pu(){Us.stop()}function Tg(){Us.start()}let Us=new v_;Us.setAnimationLoop(Eg),typeof self<"u"&&Us.setContext(self),this.setAnimationLoop=function(C){Bo=C,Ht.setAnimationLoop(C),C===null?Us.stop():Us.start()},Ht.addEventListener("sessionstart",pu),Ht.addEventListener("sessionend",Tg),this.render=function(C,G){if(G!==void 0&&G.isCamera!==!0){Kt("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(P===!0)return;N!==null&&N.renderStart(C,G);let Q=Ht.enabled===!0&&Ht.isPresenting===!0,K=T!==null&&(tt===null||Q)&&T.begin(A,tt);if(C.matrixWorldAutoUpdate===!0&&C.updateMatrixWorld(),G.parent===null&&G.matrixWorldAutoUpdate===!0&&G.updateMatrixWorld(),Ht.enabled===!0&&Ht.isPresenting===!0&&(T===null||T.isCompositing()===!1)&&(Ht.cameraAutoUpdate===!0&&Ht.updateCamera(G),G=Ht.getCamera()),C.isScene===!0&&C.onBeforeRender(A,C,G,tt),b=yt.get(C,y.length),b.init(G),b.state.textureUnits=H.getTextureUnits(),y.push(b),mt.multiplyMatrices(G.projectionMatrix,G.matrixWorldInverse),ut.setFromProjectionMatrix(mt,_i,G.reversedDepth),vt=this.localClippingEnabled,pt=At.init(this.clippingPlanes,vt),x=_t.get(C,S.length),x.init(),S.push(x),Ht.enabled===!0&&Ht.isPresenting===!0){let kt=A.xr.getDepthSensingMesh();kt!==null&&mp(kt,G,-1/0,A.sortObjects)}mp(C,G,0,A.sortObjects),x.finish(),N!==null&&N.updateLights(b.state.lightsArray),A.sortObjects===!0&&x.sort(wt,te),V=Ht.enabled===!1||Ht.isPresenting===!1||Ht.hasDepthSensing()===!1,V&&Qt.addToRenderList(x,C),this.info.render.frame++,this.info.autoReset===!0&&this.info.reset(),pt===!0&&At.beginShadows();let J=b.state.shadowsArray;if(Ft.render(J,C,G),pt===!0&&At.endShadows(),(K&&T.hasRenderPass())===!1){let kt=x.opaque,Dt=x.transmissive;if(b.setupLights(),G.isArrayCamera){let Xt=G.cameras;if(Dt.length>0)for(let Jt=0,pe=Xt.length;Jt<pe;Jt++){let ve=Xt[Jt];Rg(kt,Dt,C,ve)}V&&Qt.render(C);for(let Jt=0,pe=Xt.length;Jt<pe;Jt++){let ve=Xt[Jt];Ag(x,C,ve,ve.viewport)}}else Dt.length>0&&Rg(kt,Dt,C,G),V&&Qt.render(C),Ag(x,C,G)}tt!==null&&W===0&&(H.updateMultisampleRenderTarget(tt),H.updateRenderTargetMipmap(tt)),K&&T.end(A),C.isScene===!0&&C.onAfterRender(A,C,G),Et.resetDefaultState(),Z=-1,at=null,y.pop(),y.length>0?(b=y[y.length-1],H.setTextureUnits(b.state.textureUnits),pt===!0&&At.setGlobalState(A.clippingPlanes,b.state.camera)):b=null,S.pop(),S.length>0?x=S[S.length-1]:x=null,N!==null&&N.renderEnd()};function mp(C,G,Q,K){if(C.visible===!1)return;if(C.layers.test(G.layers)){if(C.isGroup)Q=C.renderOrder;else if(C.isLOD)C.autoUpdate===!0&&C.update(G);else if(C.isLightProbeGrid)b.pushLightProbeGrid(C);else if(C.isLight)b.pushLight(C),C.castShadow&&b.pushShadow(C);else if(C.isSprite){if(!C.frustumCulled||C.intersectsFrustum(ut)){K&&Vt.setFromMatrixPosition(C.matrixWorld).applyMatrix4(mt);let kt=j.update(C),Dt=C.material;Dt.visible&&x.push(C,kt,Dt,Q,Vt.z,null,G)}}else if((C.isMesh||C.isLine||C.isPoints)&&(!C.frustumCulled||C.intersectsFrustum(ut))){let kt=j.update(C),Dt=C.material;if(K&&(C.boundingSphere!==void 0?(C.boundingSphere===null&&C.computeBoundingSphere(),Vt.copy(C.boundingSphere.center)):(kt.boundingSphere===null&&kt.computeBoundingSphere(),Vt.copy(kt.boundingSphere.center)),Vt.applyMatrix4(C.matrixWorld).applyMatrix4(mt)),Array.isArray(Dt)){let Xt=kt.groups;for(let Jt=0,pe=Xt.length;Jt<pe;Jt++){let ve=Xt[Jt],qt=Dt[ve.materialIndex];qt&&qt.visible&&x.push(C,kt,qt,Q,Vt.z,ve,G)}}else Dt.visible&&x.push(C,kt,Dt,Q,Vt.z,null,G)}}let Nt=C.children;for(let kt=0,Dt=Nt.length;kt<Dt;kt++)mp(Nt[kt],G,Q,K)}function Ag(C,G,Q,K){let{opaque:J,transmissive:Nt,transparent:kt}=C;b.setupLightsView(Q),pt===!0&&At.setGlobalState(A.clippingPlanes,Q),K&&E.viewport(lt.copy(K)),J.length>0&&mu(J,G,Q),Nt.length>0&&mu(Nt,G,Q),kt.length>0&&mu(kt,G,Q),E.buffers.depth.setTest(!0),E.buffers.depth.setMask(!0),E.buffers.color.setMask(!0),E.setPolygonOffset(!1)}function Rg(C,G,Q,K){if((Q.isScene===!0?Q.overrideMaterial:null)!==null)return;if(b.state.transmissionRenderTarget[K.id]===void 0){let qt=rt.has("EXT_color_buffer_half_float")||rt.has("EXT_color_buffer_float");b.state.transmissionRenderTarget[K.id]=new ze(1,1,{generateMipmaps:!0,type:qt?ln:An,minFilter:Nn,samples:Math.max(4,R.samples),stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:me.workingColorSpace})}let Nt=b.state.transmissionRenderTarget[K.id],kt=K.viewport||lt;Nt.setSize(kt.z*A.transmissionResolutionScale,kt.w*A.transmissionResolutionScale);let Dt=A.getRenderTarget(),Xt=A.getActiveCubeFace(),Jt=A.getActiveMipmapLevel();A.setRenderTarget(Nt),A.getClearColor(ae),ie=A.getClearAlpha(),ie<1&&A.setClearColor(16777215,.5),A.clear(),V&&Qt.render(Q);let pe=A.toneMapping;A.toneMapping=Xi;let ve=K.viewport;if(K.viewport!==void 0&&(K.viewport=void 0),b.setupLightsView(K),pt===!0&&At.setGlobalState(A.clippingPlanes,K),mu(C,Q,K),H.updateMultisampleRenderTarget(Nt),H.updateRenderTargetMipmap(Nt),rt.has("WEBGL_multisampled_render_to_texture")===!1){let qt=!1;for(let Ne=0,gn=G.length;Ne<gn;Ne++){let Ze=G[Ne],{object:We,geometry:Wn,material:Ot,group:si}=Ze;if(Ot.side===On&&We.layers.test(K.layers)){let Ee=Ot.side;Ot.side=Tn,Ot.needsUpdate=!0,Cg(We,Q,K,Wn,Ot,si),Ot.side=Ee,Ot.needsUpdate=!0,qt=!0}}qt===!0&&(H.updateMultisampleRenderTarget(Nt),H.updateRenderTargetMipmap(Nt))}A.setRenderTarget(Dt,Xt,Jt),A.setClearColor(ae,ie),ve!==void 0&&(K.viewport=ve),A.toneMapping=pe}function mu(C,G,Q){let K=G.isScene===!0?G.overrideMaterial:null;for(let J=0,Nt=C.length;J<Nt;J++){let kt=C[J],{object:Dt,geometry:Xt,group:Jt}=kt,pe=kt.material;pe.allowOverride===!0&&K!==null&&(pe=K),Dt.layers.test(Q.layers)&&Cg(Dt,G,Q,Xt,pe,Jt)}}function Cg(C,G,Q,K,J,Nt){N!==null&&J.isNodeMaterial&&N.setObject(C,J),C.onBeforeRender(A,G,Q,K,J,Nt),C.modelViewMatrix.multiplyMatrices(Q.matrixWorldInverse,C.matrixWorld),C.normalMatrix.getNormalMatrix(C.modelViewMatrix),J.onBeforeRender(A,G,Q,K,C,Nt),J.transparent===!0&&J.side===On&&J.forceSinglePass===!1?(J.side=Tn,J.needsUpdate=!0,A.renderBufferDirect(Q,G,K,J,C,Nt),J.side=Kr,J.needsUpdate=!0,A.renderBufferDirect(Q,G,K,J,C,Nt),J.side=On):A.renderBufferDirect(Q,G,K,J,C,Nt),C.onAfterRender(A,G,Q,K,J,Nt)}function gu(C,G,Q){G.isScene!==!0&&(G=Wt);let K=z.get(C),J=b.state.lights,Nt=b.state.shadowsArray,kt=J.state.version,Dt=gt.getParameters(C,J.state,Nt,G,Q,b.state.lightProbeGridArray),Xt=gt.getProgramCacheKey(Dt),Jt=K.programs;K.environment=C.isMeshStandardMaterial||C.isMeshLambertMaterial||C.isMeshPhongMaterial?G.environment:null,K.fog=G.fog;let pe=C.isMeshStandardMaterial||C.isMeshLambertMaterial&&!C.envMap||C.isMeshPhongMaterial&&!C.envMap;K.envMap=nt.get(C.envMap||K.environment,pe),K.envMapRotation=K.environment!==null&&C.envMap===null?G.environmentRotation:C.envMapRotation,Jt===void 0&&(C.addEventListener("dispose",ri),Jt=new Map,K.programs=Jt);let ve=Jt.get(Xt);if(ve!==void 0){if(K.currentProgram===ve&&K.lightsStateVersion===kt)return Lg(C,Dt),ve}else Dt.uniforms=gt.getUniforms(C),N!==null&&C.isNodeMaterial&&N.build(C,Q,Dt),C.onBeforeCompile(Dt,A),ve=gt.acquireProgram(Dt,Xt),Jt.set(Xt,ve),K.uniforms=Dt.uniforms;let qt=K.uniforms;return(!C.isShaderMaterial&&!C.isRawShaderMaterial||C.clipping===!0)&&(qt.clippingPlanes=At.uniform),Lg(C,Dt),K.needsLights=yy(C),K.lightsStateVersion=kt,K.needsLights&&(qt.ambientLightColor.value=J.state.ambient,qt.lightProbe.value=J.state.probe,qt.sunLights.value=J.state.sun,qt.sunLightShadows.value=J.state.sunShadow,qt.directionalLights.value=J.state.directional,qt.directionalLightShadows.value=J.state.directionalShadow,qt.spotLights.value=J.state.spot,qt.spotLightShadows.value=J.state.spotShadow,qt.rectAreaLights.value=J.state.rectArea,qt.ltc_1.value=J.state.rectAreaLTC1,qt.ltc_2.value=J.state.rectAreaLTC2,qt.pointLights.value=J.state.point,qt.pointLightShadows.value=J.state.pointShadow,qt.hemisphereLights.value=J.state.hemi,qt.sunShadowMatrix.value=J.state.sunShadowMatrix,qt.sunShadowCascade.value=J.state.sunShadowCascade,qt.directionalShadowMatrix.value=J.state.directionalShadowMatrix,qt.spotLightMatrix.value=J.state.spotLightMatrix,qt.spotLightMap.value=J.state.spotLightMap,qt.pointShadowMatrix.value=J.state.pointShadowMatrix),K.lightProbeGrid=b.state.lightProbeGridArray.length>0,K.currentProgram=ve,K.uniformsList=null,ve}function Ig(C){if(C.uniformsList===null){let G=C.currentProgram.getUniforms();C.uniformsList=rl.seqWithValue(G.seq,C.uniforms)}return C.uniformsList}function Lg(C,G){let Q=z.get(C);Q.outputColorSpace=G.outputColorSpace,Q.batching=G.batching,Q.batchingColor=G.batchingColor,Q.instancing=G.instancing,Q.instancingColor=G.instancingColor,Q.instancingMorph=G.instancingMorph,Q.skinning=G.skinning,Q.morphTargets=G.morphTargets,Q.morphNormals=G.morphNormals,Q.morphColors=G.morphColors,Q.morphTargetsCount=G.morphTargetsCount,Q.numClippingPlanes=G.numClippingPlanes,Q.numIntersection=G.numClipIntersection,Q.vertexAlphas=G.vertexAlphas,Q.vertexTangents=G.vertexTangents,Q.toneMapping=G.toneMapping}function xy(C,G){if(C.length===0)return null;if(C.length===1)return C[0].texture!==null?C[0]:null;_.setFromMatrixPosition(G.matrixWorld);for(let Q=0,K=C.length;Q<K;Q++){let J=C[Q];if(J.texture!==null&&J.boundingBox.containsPoint(_))return J}return null}function vy(C,G,Q,K,J){G.isScene!==!0&&(G=Wt),H.resetTextureUnits();let Nt=G.fog,kt=K.isMeshStandardMaterial||K.isMeshLambertMaterial||K.isMeshPhongMaterial?G.environment:null,Dt=tt===null?A.outputColorSpace:tt.isXRRenderTarget===!0?tt.texture.colorSpace:me.workingColorSpace,Xt=K.isMeshStandardMaterial||K.isMeshLambertMaterial&&!K.envMap||K.isMeshPhongMaterial&&!K.envMap,Jt=nt.get(K.envMap||kt,Xt),pe=K.vertexColors===!0&&!!Q.attributes.color&&Q.attributes.color.itemSize===4,ve=!!Q.attributes.tangent&&(!!K.normalMap||K.anisotropy>0),qt=!!Q.morphAttributes.position,Ne=!!Q.morphAttributes.normal,gn=!!Q.morphAttributes.color,Ze=Xi;K.toneMapped&&(tt===null||tt.isXRRenderTarget===!0)&&(Ze=A.toneMapping);let We=Q.morphAttributes.position||Q.morphAttributes.normal||Q.morphAttributes.color,Wn=We!==void 0?We.length:0,Ot=z.get(K),si=b.state.lights;if(pt===!0&&(vt===!0||C!==at)){let Ye=C===at&&K.id===Z;At.setState(K,C,Ye)}let Ee=!1;K.version===Ot.__version?(Ot.needsLights&&Ot.lightsStateVersion!==si.state.version||Ot.outputColorSpace!==Dt||J.isBatchedMesh&&Ot.batching===!1||!J.isBatchedMesh&&Ot.batching===!0||J.isBatchedMesh&&Ot.batchingColor===!0&&J._colorsTexture===null||J.isBatchedMesh&&Ot.batchingColor===!1&&J._colorsTexture!==null||J.isInstancedMesh&&Ot.instancing===!1||!J.isInstancedMesh&&Ot.instancing===!0||J.isSkinnedMesh&&Ot.skinning===!1||!J.isSkinnedMesh&&Ot.skinning===!0||J.isInstancedMesh&&Ot.instancingColor===!0&&J.instanceColor===null||J.isInstancedMesh&&Ot.instancingColor===!1&&J.instanceColor!==null||J.isInstancedMesh&&Ot.instancingMorph===!0&&J.morphTexture===null||J.isInstancedMesh&&Ot.instancingMorph===!1&&J.morphTexture!==null||Ot.envMap!==Jt||K.fog===!0&&Ot.fog!==Nt||Ot.numClippingPlanes!==void 0&&(Ot.numClippingPlanes!==At.numPlanes||Ot.numIntersection!==At.numIntersection)||Ot.vertexAlphas!==pe||Ot.vertexTangents!==ve||Ot.morphTargets!==qt||Ot.morphNormals!==Ne||Ot.morphColors!==gn||Ot.toneMapping!==Ze||Ot.morphTargetsCount!==Wn||!!Ot.lightProbeGrid!=b.state.lightProbeGridArray.length>0)&&(Ee=!0):(Ee=!0,Ot.__version=K.version);let Oi=Ot.currentProgram;Ee===!0&&(Oi=gu(K,G,J),N&&K.isNodeMaterial&&N.onUpdateProgram(K,Oi,Ot));let yr=!1,is=!1,Oo=!1,He=Oi.getUniforms(),hn=Ot.uniforms;if(E.useProgram(Oi.program)&&(yr=!0,is=!0,Oo=!0),K.id!==Z&&(Z=K.id,is=!0),Ot.needsLights){let Ye=xy(b.state.lightProbeGridArray,J);Ot.lightProbeGrid!==Ye&&(Ot.lightProbeGrid=Ye,is=!0)}if(yr||at!==C){E.buffers.depth.getReversed()&&C.reversedDepth!==!0&&(C._reversedDepth=!0,C.updateProjectionMatrix()),He.setValue(I,"projectionMatrix",C.projectionMatrix),He.setValue(I,"viewMatrix",C.matrixWorldInverse);let ss=He.map.cameraPosition;ss!==void 0&&ss.setValue(I,Mt.setFromMatrixPosition(C.matrixWorld)),R.logarithmicDepthBuffer&&He.setValue(I,"logDepthBufFC",2/(Math.log(C.far+1)/Math.LN2)),(K.isMeshPhongMaterial||K.isMeshToonMaterial||K.isMeshLambertMaterial||K.isMeshBasicMaterial||K.isMeshStandardMaterial||K.isShaderMaterial)&&He.setValue(I,"isOrthographic",C.isOrthographicCamera===!0),at!==C&&(at=C,is=!0,Oo=!0)}if(Ot.needsLights&&(si.state.sunShadowMap.length>0&&He.setValue(I,"sunShadowMap",si.state.sunShadowMap,H),si.state.directionalShadowMap.length>0&&He.setValue(I,"directionalShadowMap",si.state.directionalShadowMap,H),si.state.spotShadowMap.length>0&&He.setValue(I,"spotShadowMap",si.state.spotShadowMap,H),si.state.pointShadowMap.length>0&&He.setValue(I,"pointShadowMap",si.state.pointShadowMap,H)),J.isSkinnedMesh){He.setOptional(I,J,"bindMatrix"),He.setOptional(I,J,"bindMatrixInverse");let Ye=J.skeleton;Ye&&(Ye.boneTexture===null&&Ye.computeBoneTexture(),He.setValue(I,"boneTexture",Ye.boneTexture,H))}J.isBatchedMesh&&(He.setOptional(I,J,"batchingTexture"),He.setValue(I,"batchingTexture",J._matricesTexture,H),He.setOptional(I,J,"batchingIdTexture"),He.setValue(I,"batchingIdTexture",J._indirectTexture,H),He.setOptional(I,J,"batchingColorTexture"),J._colorsTexture!==null&&He.setValue(I,"batchingColorTexture",J._colorsTexture,H));let rs=Q.morphAttributes;if((rs.position!==void 0||rs.normal!==void 0||rs.color!==void 0)&&k.update(J,Q,Oi),(is||Ot.receiveShadow!==J.receiveShadow)&&(Ot.receiveShadow=J.receiveShadow,He.setValue(I,"receiveShadow",J.receiveShadow)),(K.isMeshStandardMaterial||K.isMeshLambertMaterial||K.isMeshPhongMaterial)&&K.envMap===null&&G.environment!==null&&(hn.envMapIntensity.value=G.environmentIntensity),hn.dfgLUT!==void 0&&(hn.dfgLUT.value=oT()),is){if(He.setValue(I,"toneMappingExposure",A.toneMappingExposure),Ot.needsLights&&_y(hn,Oo),Nt&&K.fog===!0&&Tt.refreshFogUniforms(hn,Nt),Tt.refreshMaterialUniforms(hn,K,ft,it,b.state.transmissionRenderTarget[C.id]),Ot.needsLights&&Ot.lightProbeGrid){let Ye=Ot.lightProbeGrid;hn.probesSH.value=Ye.texture,hn.probesMin.value.copy(Ye.boundingBox.min),hn.probesMax.value.copy(Ye.boundingBox.max),hn.probesResolution.value.copy(Ye.resolution)}rl.upload(I,Ig(Ot),hn,H)}if(K.isShaderMaterial&&K.uniformsNeedUpdate===!0&&(rl.upload(I,Ig(Ot),hn,H),K.uniformsNeedUpdate=!1),K.isSpriteMaterial&&He.setValue(I,"center",J.center),He.setValue(I,"modelViewMatrix",J.modelViewMatrix),He.setValue(I,"normalMatrix",J.normalMatrix),He.setValue(I,"modelMatrix",J.matrixWorld),K.uniformsGroups!==void 0){let Ye=K.uniformsGroups;for(let ss=0,zo=Ye.length;ss<zo;ss++){let Dg=Ye[ss];dt.update(Dg,Oi),dt.bind(Dg,Oi)}}return Oi}function _y(C,G){C.ambientLightColor.needsUpdate=G,C.lightProbe.needsUpdate=G,C.sunLights.needsUpdate=G,C.sunLightShadows.needsUpdate=G,C.directionalLights.needsUpdate=G,C.directionalLightShadows.needsUpdate=G,C.pointLights.needsUpdate=G,C.pointLightShadows.needsUpdate=G,C.spotLights.needsUpdate=G,C.spotLightShadows.needsUpdate=G,C.rectAreaLights.needsUpdate=G,C.hemisphereLights.needsUpdate=G}function yy(C){return C.isMeshLambertMaterial||C.isMeshToonMaterial||C.isMeshPhongMaterial||C.isMeshStandardMaterial||C.isShadowMaterial||C.isShaderMaterial&&C.lights===!0}this.getActiveCubeFace=function(){return q},this.getActiveMipmapLevel=function(){return W},this.getRenderTarget=function(){return tt},this.setRenderTargetTextures=function(C,G,Q){let K=z.get(C);K.__autoAllocateDepthBuffer=C.resolveDepthBuffer===!1,K.__autoAllocateDepthBuffer===!1&&(K.__useRenderToTexture=!1),z.get(C.texture).__webglTexture=G,z.get(C.depthTexture).__webglTexture=K.__autoAllocateDepthBuffer?void 0:Q,K.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(C,G){let Q=z.get(C);Q.__webglFramebuffer=G,Q.__useDefaultFramebuffer=G===void 0},this.setRenderTarget=function(C,G=0,Q=0){tt=C,q=G,W=Q;let K=null,J=!1,Nt=!1;if(C){let Dt=z.get(C);if(Dt.__useDefaultFramebuffer!==void 0){E.bindFramebuffer(I.FRAMEBUFFER,Dt.__webglFramebuffer),lt.copy(C.viewport),Bt.copy(C.scissor),Ct=C.scissorTest,E.viewport(lt),E.scissor(Bt),E.setScissorTest(Ct),Z=-1;return}else if(Dt.__webglFramebuffer===void 0)H.setupRenderTarget(C);else if(Dt.__hasExternalTextures)H.rebindTextures(C,z.get(C.texture).__webglTexture,z.get(C.depthTexture).__webglTexture);else if(C.depthBuffer){let pe=C.depthTexture;if(Dt.__boundDepthTexture!==pe){if(pe!==null&&z.has(pe)&&(C.width!==pe.image.width||C.height!==pe.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");H.setupDepthRenderbuffer(C)}}let Xt=C.texture;(Xt.isData3DTexture||Xt.isDataArrayTexture||Xt.isCompressedArrayTexture)&&(Nt=!0);let Jt=z.get(C).__webglFramebuffer;C.isWebGLCubeRenderTarget?(Array.isArray(Jt[G])?K=Jt[G][Q]:K=Jt[G],J=!0):C.samples>0&&H.useMultisampledRTT(C)===!1?K=z.get(C).__webglMultisampledFramebuffer:Array.isArray(Jt)?K=Jt[Q]:K=Jt,lt.copy(C.viewport),Bt.copy(C.scissor),Ct=C.scissorTest}else lt.copy(xt).multiplyScalar(ft).floor(),Bt.copy(zt).multiplyScalar(ft).floor(),Ct=he;if(Q!==0&&(K=U),E.bindFramebuffer(I.FRAMEBUFFER,K)&&E.drawBuffers(C,K),E.viewport(lt),E.scissor(Bt),E.setScissorTest(Ct),J){let Dt=z.get(C.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_CUBE_MAP_POSITIVE_X+G,Dt.__webglTexture,Q)}else if(Nt){let Dt=G;for(let Xt=0;Xt<C.textures.length;Xt++){let Jt=z.get(C.textures[Xt]);I.framebufferTextureLayer(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0+Xt,Jt.__webglTexture,Q,Dt)}}else if(C!==null&&Q!==0){let Dt=z.get(C.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,Dt.__webglTexture,Q)}Z=-1};function Pg(C){let G=z.get(C);return(G.__readFormat!==C.format||G.__readType!==C.type)&&(G.__readFormat=C.format,G.__readType=C.type,G.__formatReadable=R.textureFormatReadable(C.format),G.__typeReadable=R.textureTypeReadable(C.type)),G}this.readRenderTargetPixels=function(C,G,Q,K,J,Nt,kt,Dt=0){if(!(C&&C.isWebGLRenderTarget)){Kt("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Xt=z.get(C).__webglFramebuffer;if(C.isWebGLCubeRenderTarget&&kt!==void 0&&(Xt=Xt[kt]),Xt){E.bindFramebuffer(I.FRAMEBUFFER,Xt);try{let Jt=C.textures[Dt],pe=Jt.format,ve=Jt.type;C.textures.length>1&&I.readBuffer(I.COLOR_ATTACHMENT0+Dt);let qt=Pg(Jt);if(qt.__formatReadable===!1){Kt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(qt.__typeReadable===!1){Kt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}G>=0&&G<=C.width-K&&Q>=0&&Q<=C.height-J&&I.readPixels(G,Q,K,J,St.convert(pe),St.convert(ve),Nt)}finally{let Jt=tt!==null?z.get(tt).__webglFramebuffer:null;E.bindFramebuffer(I.FRAMEBUFFER,Jt)}}},this.readRenderTargetPixelsAsync=async function(C,G,Q,K,J,Nt,kt,Dt=0){if(!(C&&C.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Xt=z.get(C).__webglFramebuffer;if(C.isWebGLCubeRenderTarget&&kt!==void 0&&(Xt=Xt[kt]),Xt)if(G>=0&&G<=C.width-K&&Q>=0&&Q<=C.height-J){E.bindFramebuffer(I.FRAMEBUFFER,Xt);let Jt=C.textures[Dt],pe=Jt.format,ve=Jt.type;C.textures.length>1&&I.readBuffer(I.COLOR_ATTACHMENT0+Dt);let qt=Pg(Jt);if(qt.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(qt.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Ne=I.createBuffer();I.bindBuffer(I.PIXEL_PACK_BUFFER,Ne),I.bufferData(I.PIXEL_PACK_BUFFER,Nt.byteLength,I.STREAM_READ),I.readPixels(G,Q,K,J,St.convert(pe),St.convert(ve),0),I.bindBuffer(I.PIXEL_PACK_BUFFER,null);let gn=tt!==null?z.get(tt).__webglFramebuffer:null;E.bindFramebuffer(I.FRAMEBUFFER,gn);let Ze=I.fenceSync(I.SYNC_GPU_COMMANDS_COMPLETE,0);return I.flush(),await zv(I,Ze,4),I.bindBuffer(I.PIXEL_PACK_BUFFER,Ne),I.getBufferSubData(I.PIXEL_PACK_BUFFER,0,Nt),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),I.deleteBuffer(Ne),I.deleteSync(Ze),Nt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(C,G=null,Q=0){let K=Math.pow(2,-Q),J=Math.floor(C.image.width*K),Nt=Math.floor(C.image.height*K),kt=G!==null?G.x:0,Dt=G!==null?G.y:0;H.setTexture2D(C,0),I.copyTexSubImage2D(I.TEXTURE_2D,Q,0,0,kt,Dt,J,Nt),E.unbindTexture()},this.copyTextureToTexture=function(C,G,Q=null,K=null,J=0,Nt=0){let kt,Dt,Xt,Jt,pe,ve,qt,Ne,gn,Ze=C.isCompressedTexture?C.mipmaps[Nt]:C.image;if(Q!==null)kt=Q.max.x-Q.min.x,Dt=Q.max.y-Q.min.y,Xt=Q.isBox3?Q.max.z-Q.min.z:1,Jt=Q.min.x,pe=Q.min.y,ve=Q.isBox3?Q.min.z:0;else{let hn=Math.pow(2,-J);kt=Math.floor(Ze.width*hn),Dt=Math.floor(Ze.height*hn),C.isDataArrayTexture?Xt=Ze.depth:C.isData3DTexture?Xt=Math.floor(Ze.depth*hn):Xt=1,Jt=0,pe=0,ve=0}K!==null?(qt=K.x,Ne=K.y,gn=K.z):(qt=0,Ne=0,gn=0);let We=St.convert(G.format),Wn=St.convert(G.type),Ot;G.isData3DTexture?(H.setTexture3D(G,0),Ot=I.TEXTURE_3D):G.isDataArrayTexture||G.isCompressedArrayTexture?(H.setTexture2DArray(G,0),Ot=I.TEXTURE_2D_ARRAY):(H.setTexture2D(G,0),Ot=I.TEXTURE_2D),E.activeTexture(I.TEXTURE0),E.pixelStorei(I.UNPACK_FLIP_Y_WEBGL,G.flipY),E.pixelStorei(I.UNPACK_PREMULTIPLY_ALPHA_WEBGL,G.premultiplyAlpha),E.pixelStorei(I.UNPACK_ALIGNMENT,G.unpackAlignment);let si=E.getParameter(I.UNPACK_ROW_LENGTH),Ee=E.getParameter(I.UNPACK_IMAGE_HEIGHT),Oi=E.getParameter(I.UNPACK_SKIP_PIXELS),yr=E.getParameter(I.UNPACK_SKIP_ROWS),is=E.getParameter(I.UNPACK_SKIP_IMAGES);E.pixelStorei(I.UNPACK_ROW_LENGTH,Ze.width),E.pixelStorei(I.UNPACK_IMAGE_HEIGHT,Ze.height),E.pixelStorei(I.UNPACK_SKIP_PIXELS,Jt),E.pixelStorei(I.UNPACK_SKIP_ROWS,pe),E.pixelStorei(I.UNPACK_SKIP_IMAGES,ve);let Oo=C.isDataArrayTexture||C.isData3DTexture,He=G.isDataArrayTexture||G.isData3DTexture;if(C.isDepthTexture){let hn=z.get(C),rs=z.get(G),Ye=z.get(hn.__renderTarget),ss=z.get(rs.__renderTarget);E.bindFramebuffer(I.READ_FRAMEBUFFER,Ye.__webglFramebuffer),E.bindFramebuffer(I.DRAW_FRAMEBUFFER,ss.__webglFramebuffer);for(let zo=0;zo<Xt;zo++)Oo&&(I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,z.get(C).__webglTexture,J,ve+zo),I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,z.get(G).__webglTexture,Nt,gn+zo)),I.blitFramebuffer(Jt,pe,kt,Dt,qt,Ne,kt,Dt,I.DEPTH_BUFFER_BIT,I.NEAREST);E.bindFramebuffer(I.READ_FRAMEBUFFER,null),E.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else if(J!==0||C.isRenderTargetTexture||z.has(C)){let hn=z.get(C),rs=z.get(G);E.bindFramebuffer(I.READ_FRAMEBUFFER,D),E.bindFramebuffer(I.DRAW_FRAMEBUFFER,O);for(let Ye=0;Ye<Xt;Ye++)Oo?I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,hn.__webglTexture,J,ve+Ye):I.framebufferTexture2D(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,hn.__webglTexture,J),He?I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,rs.__webglTexture,Nt,gn+Ye):I.framebufferTexture2D(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,rs.__webglTexture,Nt),J!==0?I.blitFramebuffer(Jt,pe,kt,Dt,qt,Ne,kt,Dt,I.COLOR_BUFFER_BIT,I.NEAREST):He?I.copyTexSubImage3D(Ot,Nt,qt,Ne,gn+Ye,Jt,pe,kt,Dt):I.copyTexSubImage2D(Ot,Nt,qt,Ne,Jt,pe,kt,Dt);E.bindFramebuffer(I.READ_FRAMEBUFFER,null),E.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else He?C.isDataTexture||C.isData3DTexture?I.texSubImage3D(Ot,Nt,qt,Ne,gn,kt,Dt,Xt,We,Wn,Ze.data):G.isCompressedArrayTexture?I.compressedTexSubImage3D(Ot,Nt,qt,Ne,gn,kt,Dt,Xt,We,Ze.data):I.texSubImage3D(Ot,Nt,qt,Ne,gn,kt,Dt,Xt,We,Wn,Ze):C.isDataTexture?I.texSubImage2D(I.TEXTURE_2D,Nt,qt,Ne,kt,Dt,We,Wn,Ze.data):C.isCompressedTexture?I.compressedTexSubImage2D(I.TEXTURE_2D,Nt,qt,Ne,Ze.width,Ze.height,We,Ze.data):I.texSubImage2D(I.TEXTURE_2D,Nt,qt,Ne,kt,Dt,We,Wn,Ze);E.pixelStorei(I.UNPACK_ROW_LENGTH,si),E.pixelStorei(I.UNPACK_IMAGE_HEIGHT,Ee),E.pixelStorei(I.UNPACK_SKIP_PIXELS,Oi),E.pixelStorei(I.UNPACK_SKIP_ROWS,yr),E.pixelStorei(I.UNPACK_SKIP_IMAGES,is),Nt===0&&G.generateMipmaps&&I.generateMipmap(Ot),E.unbindTexture()},this.initRenderTarget=function(C){z.get(C).__webglFramebuffer===void 0&&H.setupRenderTarget(C)},this.initTexture=function(C){C.isCubeTexture?H.setTextureCube(C,0):C.isData3DTexture?H.setTexture3D(C,0):C.isDataArrayTexture||C.isCompressedArrayTexture?H.setTexture2DArray(C,0):H.setTexture2D(C,0),E.unbindTexture()},this.resetState=function(){q=0,W=0,tt=null,E.reset(),Et.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return _i}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=me._getDrawingBufferColorSpace(t),e.unpackColorSpace=me._getUnpackColorSpace()}};function A_(i,t=!1){let e=i[0].index!==null,n=new Set(Object.keys(i[0].attributes)),r=new Set(Object.keys(i[0].morphAttributes)),s={},o={},a=i[0].morphTargetsRelative,l=new Pt,c=0;for(let h=0;h<i.length;++h){let u=i[h],f=0;if(e!==(u.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let d in u.attributes){if(!n.has(d))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have compatible attributes; make sure "'+d+'" attribute exists among all geometries, or in none of them.'),null;s[d]===void 0&&(s[d]=[]),s[d].push(u.attributes[d]),f++}if(f!==n.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of attributes."),null;if(a!==u.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let d in u.morphAttributes){if(!r.has(d))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+".  .morphAttributes must be consistent throughout all geometries."),null;o[d]===void 0&&(o[d]=[]),o[d].push(u.morphAttributes[d])}if(t){let d;if(e)d=u.index.count;else if(u.attributes.position!==void 0)d=u.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". The geometry must have either an index or a position attribute"),null;l.addGroup(c,d,h),c+=d}}if(e){let h=0,u=[];for(let f=0;f<i.length;++f){let d=i[f].index;for(let p=0;p<d.count;++p)u.push(d.getX(p)+h);h+=i[f].attributes.position.count}l.setIndex(u)}for(let h in s){let u=T_(s[h]);if(!u)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" attribute."),null;l.setAttribute(h,u)}for(let h in o){let u=o[h][0].length;if(u!==0){l.morphAttributes=l.morphAttributes||{},l.morphAttributes[h]=[];for(let f=0;f<u;++f){let d=[];for(let v=0;v<o[h].length;++v)d.push(o[h][v][f]);let p=T_(d);if(!p)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" morphAttribute."),null;l.morphAttributes[h].push(p)}}}return l}function T_(i){let t,e,n,r=-1,s=0;for(let c=0;c<i.length;++c){let h=i[c];if(t===void 0&&(t=h.array.constructor),t!==h.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(e===void 0&&(e=h.itemSize),e!==h.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(n===void 0&&(n=h.normalized),n!==h.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(r===-1&&(r=h.gpuType),r!==h.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;s+=h.count*e}let o=new t(s),a=new le(o,e,n),l=0;for(let c=0;c<i.length;++c){let h=i[c];if(h.isInterleavedBufferAttribute){let u=l/e;for(let f=0,d=h.count;f<d;f++)for(let p=0;p<e;p++){let v=h.getComponent(f,p);a.setComponent(f+u,p,v)}}else o.set(h.array,l);l+=h.count*e}return r!==void 0&&(a.gpuType=r),a}var ol={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};var fi=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},aT=new Wi(-1,1,1,-1,0,1),S0=class extends Pt{constructor(){super(),this.setAttribute("position",new ct([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new ct([0,2,0,0,2,0],2))}},lT=new S0,qi=class{constructor(t){this._mesh=new It(lT,t)}dispose(){this._mesh.geometry.dispose()}render(t){t.render(this._mesh,aT)}get material(){return this._mesh.material}set material(t){this._mesh.material=t}};var Nd=class extends fi{constructor(t,e="tDiffuse"){super(),this.textureID=e,this.uniforms=null,this.material=null,t instanceof Ae?(this.uniforms=t.uniforms,this.material=t):t&&(this.uniforms=Rr.clone(t.uniforms),this.material=new Ae({name:t.name!==void 0?t.name:"unspecified",defines:Object.assign({},t.defines),uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader})),this._fsQuad=new qi(this.material)}render(t,e,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var kh=class extends fi{constructor(t,e){super(),this.scene=t,this.camera=e,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(t,e,n){let r=t.getContext(),s=t.state;s.buffers.color.setMask(!1),s.buffers.depth.setMask(!1),s.buffers.color.setLocked(!0),s.buffers.depth.setLocked(!0);let o,a;this.inverse?(o=0,a=1):(o=1,a=0),s.buffers.stencil.setTest(!0),s.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),s.buffers.stencil.setFunc(r.ALWAYS,o,4294967295),s.buffers.stencil.setClear(a),s.buffers.stencil.setLocked(!0),t.setRenderTarget(n),this.clear&&t.clear(),t.render(this.scene,this.camera),t.setRenderTarget(e),this.clear&&t.clear(),t.render(this.scene,this.camera),s.buffers.color.setLocked(!1),s.buffers.depth.setLocked(!1),s.buffers.color.setMask(!0),s.buffers.depth.setMask(!0),s.buffers.stencil.setLocked(!1),s.buffers.stencil.setFunc(r.EQUAL,1,4294967295),s.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),s.buffers.stencil.setLocked(!0)}},Fd=class extends fi{constructor(){super(),this.needsSwap=!1}render(t){t.state.buffers.stencil.setLocked(!1),t.state.buffers.stencil.setTest(!1)}};var Ud=class{constructor(t,e){if(this.renderer=t,this._pixelRatio=t.getPixelRatio(),e===void 0){let n=t.getSize(new et);this._width=n.width,this._height=n.height,e=new ze(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:ln}),e.texture.name="EffectComposer.rt1"}else this._width=e.width,this._height=e.height;this.renderTarget1=e,this.renderTarget2=e.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new Nd(ol),this.copyPass.material.blending=Pi,this.timer=new go}swapBuffers(){let t=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=t}addPass(t){this.passes.push(t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(t,e){this.passes.splice(e,0,t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(t){let e=this.passes.indexOf(t);e!==-1&&this.passes.splice(e,1)}isLastEnabledPass(t){for(let e=t+1;e<this.passes.length;e++)if(this.passes[e].enabled)return!1;return!0}render(t){this.timer.update(),t===void 0&&(t=this.timer.getDelta());let e=this.renderer.getRenderTarget(),n=!1;for(let r=0,s=this.passes.length;r<s;r++){let o=this.passes[r];if(o.enabled!==!1){if(o.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(r),o.render(this.renderer,this.writeBuffer,this.readBuffer,t,n),o.needsSwap){if(n){let a=this.renderer.getContext(),l=this.renderer.state.buffers.stencil;l.setFunc(a.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,t),l.setFunc(a.EQUAL,1,4294967295)}this.swapBuffers()}kh!==void 0&&(o instanceof kh?n=!0:o instanceof Fd&&(n=!1))}}this.renderer.setRenderTarget(e)}reset(t){if(t===void 0){let e=this.renderer.getSize(new et);this._pixelRatio=this.renderer.getPixelRatio(),this._width=e.width,this._height=e.height,t=this.renderTarget1.clone(),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=t,this.renderTarget2=t.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(t,e){this._width=t,this._height=e;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let s=0;s<this.passes.length;s++)this.passes[s].setSize(n,r)}setPixelRatio(t){this._pixelRatio=t,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var Bd=class extends fi{constructor(t,e,n=null,r=null,s=null){super(),this.scene=t,this.camera=e,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=s,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new ot}render(t,e,n){let r=t.autoClear;t.autoClear=!1;let s,o;this.overrideMaterial!==null&&(o=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(t.getClearColor(this._oldClearColor),t.setClearColor(this.clearColor,t.getClearAlpha())),this.clearAlpha!==null&&(s=t.getClearAlpha(),t.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&t.clearDepth(),t.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),t.render(this.scene,this.camera),this.clearColor!==null&&t.setClearColor(this._oldClearColor),this.clearAlpha!==null&&t.setClearAlpha(s),this.overrideMaterial!==null&&(this.scene.overrideMaterial=o),t.autoClear=r}};var R_={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new ot(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};var al=class i extends fi{constructor(t,e=1,n,r){super(),this.strength=e,this.radius=n,this.threshold=r,this.resolution=t!==void 0?new et(t.x,t.y):new et(256,256),this.clearColor=new ot(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let s=Math.round(this.resolution.x/2),o=Math.round(this.resolution.y/2);this.renderTargetBright=new ze(s,o,{type:ln,depthBuffer:!1}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let h=0;h<this.nMips;h++){let u=new ze(s,o,{type:ln,depthBuffer:!1});u.texture.name="UnrealBloomPass.h"+h,u.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(u);let f=new ze(s,o,{type:ln,depthBuffer:!1});f.texture.name="UnrealBloomPass.v"+h,f.texture.generateMipmaps=!1,this.renderTargetsVertical.push(f),s=Math.round(s/2),o=Math.round(o/2)}let a=R_;this.highPassUniforms=Rr.clone(a.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new Ae({uniforms:this.highPassUniforms,vertexShader:a.vertexShader,fragmentShader:a.fragmentShader}),this.separableBlurMaterials=[];let l=[6,10,14,18,22];s=Math.round(this.resolution.x/2),o=Math.round(this.resolution.y/2);for(let h=0;h<this.nMips;h++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(l[h])),this.separableBlurMaterials[h].uniforms.invSize.value=new et(1/s,1/o),s=Math.round(s/2),o=Math.round(o/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=e,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new L(1,1,1),new L(1,1,1),new L(1,1,1),new L(1,1,1),new L(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=Rr.clone(ol.uniforms),this.blendMaterial=new Ae({uniforms:this.copyUniforms,vertexShader:ol.vertexShader,fragmentShader:ol.fragmentShader,premultipliedAlpha:!0,blending:Tr,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new ot,this._oldClearAlpha=1,this._basic=new Pn,this._fsQuad=new qi(null)}dispose(){for(let t=0;t<this.renderTargetsHorizontal.length;t++)this.renderTargetsHorizontal[t].dispose();for(let t=0;t<this.renderTargetsVertical.length;t++)this.renderTargetsVertical[t].dispose();this.renderTargetBright.dispose();for(let t=0;t<this.separableBlurMaterials.length;t++)this.separableBlurMaterials[t].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(t,e){let n=Math.round(t/2),r=Math.round(e/2);this.renderTargetBright.setSize(n,r);for(let s=0;s<this.nMips;s++)this.renderTargetsHorizontal[s].setSize(n,r),this.renderTargetsVertical[s].setSize(n,r),this.separableBlurMaterials[s].uniforms.invSize.value=new et(1/n,1/r),n=Math.round(n/2),r=Math.round(r/2)}render(t,e,n,r,s){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),s&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=n.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=n.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let a=this.renderTargetBright;for(let l=0;l<this.nMips;l++)this._fsQuad.material=this.separableBlurMaterials[l],this.separableBlurMaterials[l].uniforms.colorTexture.value=a.texture,this.separableBlurMaterials[l].uniforms.direction.value=i.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[l]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[l].uniforms.colorTexture.value=this.renderTargetsHorizontal[l].texture,this.separableBlurMaterials[l].uniforms.direction.value=i.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[l]),t.clear(),this._fsQuad.render(t),a=this.renderTargetsVertical[l];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,s&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(n),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=o}_getSeparableBlurMaterial(t){let e=[],n=t/3;for(let o=0;o<t;o++)e.push(.39894*Math.exp(-.5*o*o/(n*n))/n);let r=[],s=[];for(let o=1;o<t;o+=2){let a=e[o],l=o+1<t?e[o+1]:0,c=a+l;r.push((o*a+(o+1)*l)/c),s.push(c)}return new Ae({defines:{KERNEL_PAIRS:r.length},uniforms:{colorTexture:{value:null},invSize:{value:new et(.5,.5)},direction:{value:new et(.5,.5)},centerWeight:{value:e[0]},gaussianOffsets:{value:r},gaussianWeights:{value:s}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(t){return new Ae({defines:{NUM_MIPS:t},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};al.BlurDirectionX=new et(1,0);al.BlurDirectionY=new et(0,1);var Hh={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var Od=class extends fi{constructor(){super(),this.isOutputPass=!0,this.uniforms=Rr.clone(Hh.uniforms),this.material=new Ms({name:Hh.name,uniforms:this.uniforms,vertexShader:Hh.vertexShader,fragmentShader:Hh.fragmentShader}),this._fsQuad=new qi(this.material),this._outputColorSpace=null,this._toneMapping=null}render(t,e,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=t.toneMappingExposure,(this._outputColorSpace!==t.outputColorSpace||this._toneMapping!==t.toneMapping)&&(this._outputColorSpace=t.outputColorSpace,this._toneMapping=t.toneMapping,this.material.defines={},me.getTransfer(this._outputColorSpace)===Te&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===ka?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===Ha?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Ga?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===Ts?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Wa?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===Xa?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===Va&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var Ni=Math.PI*2,wn=Math.PI/180,pi=(i,t,e)=>i<t?t:i>e?e:i,pr=(i,t,e)=>i+(t-i)*e,Jn=(i,t,e)=>{let n=pi((e-i)/(t-i),0,1);return n*n*(3-2*n)};function Gh(i){let t=i>>>0;return function(){t=t+1831565813>>>0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}var di=class{constructor(t){this.next=Gh(t)}f(){return this.next()}range(t,e){return t+this.next()*(e-t)}int(t,e){return t+Math.floor(this.next()*(e-t+1))}pick(t){return t[Math.floor(this.next()*t.length)]}chance(t){return this.next()<t}shuffle(t){for(let e=t.length-1;e>0;e--){let n=Math.floor(this.next()*(e+1));[t[e],t[n]]=[t[n],t[e]]}return t}weighted(t){let e=0;for(let[,r]of t)e+=r;let n=this.next()*e;for(let[r,s]of t)if((n-=s)<=0)return r;return t[t.length-1][0]}},w0=new Uint8Array(512);{let i=Gh(1337),t=[...Array(256).keys()];for(let e=255;e>0;e--){let n=Math.floor(i()*(e+1));[t[e],t[n]]=[t[n],t[e]]}for(let e=0;e<512;e++)w0[e]=t[e&255]}var zd=(i,t)=>w0[w0[i&255]+(t&255)]/255;function C_(i,t){let e=Math.floor(i),n=Math.floor(t),r=i-e,s=t-n,o=r*r*(3-2*r),a=s*s*(3-2*s),l=zd(e,n),c=zd(e+1,n),h=zd(e,n+1),u=zd(e+1,n+1);return l+(c-l)*o+(h-l)*a+(l-c-h+u)*o*a}function jn(i,t,e=5,n=2.03,r=.5){let s=0,o=1,a=.5,l=0;for(let c=0;c<e;c++)s+=a*C_(i*o+c*17.3,t*o-c*9.1),l+=a,o*=n,a*=r;return s/l}function I_(i,t,e=5){let n=0,r=1,s=.5,o=0,a=1;for(let l=0;l<e;l++){let c=1-Math.abs(C_(i*r+l*31.7,t*r+l*7.7)*2-1);c*=c,n+=c*s*a,a=c,o+=s,r*=2.05,s*=.5}return n/o}function E0(i){return i|=0,i=Math.imul(i^i>>>16,2146121005),i=Math.imul(i^i>>>15,2221713035),i^=i>>>16,(i>>>0)/4294967296}function Vh(i){return document.getElementById(i)}var fe=new zh({antialias:!1,powerPreference:"high-performance",logarithmicDepthBuffer:!0,stencil:!1});fe.outputColorSpace=Pe;fe.toneMapping=Ts;fe.toneMappingExposure=1;fe.shadowMap.enabled=!0;fe.shadowMap.type=ws;fe.domElement.id="view";document.body.prepend(fe.domElement);var zn=fe.capabilities.getMaxAnisotropy(),ge=new or,ce=new on(55,innerWidth/innerHeight,.5,16e4);ce.rotation.order="YXZ";var we={level:0,auto:!0,lines:[1440,1080,810],samples:[4,2,0],shadow:[2048,2048,1024],cloudRes:[.5,.35,.25],cloudSteps:[48,32,20],detail:[1,.8,.6],ema:16,slow:0,fast:0};function cT(i,t,e){let n=new ze(i,t,{type:ln,samples:e,depthBuffer:!0});return n.depthTexture=new cr(i,t,yn),n}var Fi={composer:null,bloom:null,target:null,extraPasses:[]};function D_(){let i=fe.getDrawingBufferSize(new et);Fi.target&&Fi.target.dispose(),Fi.target=cT(i.x,i.y,we.samples[we.level]);let t=new Ud(fe,Fi.target);t.setPixelRatio(1),t.renderToScreen=!0,t.addPass(new Bd(ge,ce));for(let e of Fi.extraPasses)t.addPass(e);Fi.bloom=new al(new et(i.x,i.y),.16,.5,.75),t.addPass(Fi.bloom),t.addPass(new Od),Fi.composer=t,t.setSize(i.x,i.y)}function N_(i){Fi.extraPasses.push(i),Fi.composer&&D_()}var L_=0,P_=0,T0=-1;function Wh(i){let t=innerWidth,e=innerHeight;if(!i&&t===L_&&e===P_&&T0===we.level)return;L_=t,P_=e;let n=pi(we.lines[we.level]/Math.max(1,e),.5,3);if(fe.setPixelRatio(n),fe.setSize(t,e),ce.aspect=t/e,ce.updateProjectionMatrix(),T0!==we.level||!Fi.composer)T0=we.level,D_();else{let r=fe.getDrawingBufferSize(new et);Fi.composer.setSize(r.x,r.y)}for(let r of hT)r()}var hT=[];addEventListener("resize",()=>Wh());function F_(i,t,e){we.ema+=(i-we.ema)*.05,we.auto&&(we.ema>45&&we.level<2?(we.slow+=t,we.slow>4&&(we.level++,we.slow=0,Wh(!0),e&&e(we.level))):we.slow=0)}function A0(){Fi.composer.render()}var R0=new Gt,Xh=class i{constructor(t){t=t||{},this.zNear=t.webGL===!0?-1:0,this.zFar=1,this.vertices={near:[new L,new L,new L,new L],far:[new L,new L,new L,new L]},t.projectionMatrix!==void 0&&this.setFromProjectionMatrix(t.projectionMatrix,t.maxFar||1e4),t.reversedDepth===!0&&(this.zNear=1,this.zFar=0)}setFromProjectionMatrix(t,e){let n=this.zNear,r=this.zFar,s=t.elements[11]===0;return R0.copy(t).invert(),this.vertices.near[0].set(1,1,n),this.vertices.near[1].set(1,-1,n),this.vertices.near[2].set(-1,-1,n),this.vertices.near[3].set(-1,1,n),this.vertices.near.forEach(function(o){o.applyMatrix4(R0)}),this.vertices.far[0].set(1,1,r),this.vertices.far[1].set(1,-1,r),this.vertices.far[2].set(-1,-1,r),this.vertices.far[3].set(-1,1,r),this.vertices.far.forEach(function(o){o.applyMatrix4(R0);let a=Math.abs(o.z);s?o.z*=Math.min(e/a,1):o.multiplyScalar(Math.min(e/a,1))}),this.vertices}split(t,e){for(;t.length>e.length;)e.push(new i);e.length=t.length;let n=this.vertices.near[0].z,r=this.vertices.far[0].z;for(let s=0;s<t.length;s++){let o=e[s];if(s===0)for(let a=0;a<4;a++)o.vertices.near[a].copy(this.vertices.near[a]);else{let a=(t[s-1]*r-n)/(r-n);for(let l=0;l<4;l++)o.vertices.near[l].lerpVectors(this.vertices.near[l],this.vertices.far[l],a)}if(s===t.length-1)for(let a=0;a<4;a++)o.vertices.far[a].copy(this.vertices.far[a]);else{let a=(t[s]*r-n)/(r-n);for(let l=0;l<4;l++)o.vertices.far[l].lerpVectors(this.vertices.near[l],this.vertices.far[l],a)}}}toSpace(t,e){for(let n=0;n<4;n++)e.vertices.near[n].copy(this.vertices.near[n]).applyMatrix4(t),e.vertices.far[n].copy(this.vertices.far[n]).applyMatrix4(t)}};var C0={lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );

vec3 geometryClearcoatNormal = vec3( 0.0 );

#ifdef USE_CLEARCOAT

	geometryClearcoatNormal = clearcoatNormal;

#endif

#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		// Iridescence F0 approximation
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif

IncidentLight directLight;

#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )

	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {

		pointLight = pointLights[ i ];

		getPointLightInfo( pointLight, geometryPosition, directLight );

		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;

		#endif

		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )

	SpotLight spotLight;
 	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;

	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {

		spotLight = spotLights[ i ];

		getSpotLightInfo( spotLight, geometryPosition, directLight );

  		// spot lights are ordered [shadows with maps, shadows without maps, maps without shadows, none]
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX

		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;

		#endif

		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && defined( USE_CSM ) && defined( CSM_CASCADES )

	DirectionalLight directionalLight;
	float linearDepth = (vViewPosition.z) / (shadowFar - cameraNear);
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif

	#if defined( USE_SHADOWMAP ) && defined( CSM_FADE )
		vec2 cascade;
		float cascadeCenter;
		float closestEdge;
		float margin;
		float csmx;
		float csmy;

		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

			directionalLight = directionalLights[ i ];
			getDirectionalLightInfo( directionalLight, directLight );

			#if ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
				// NOTE: Depth gets larger away from the camera.
				// cascade.x is closer, cascade.y is further
				cascade = CSM_cascades[ i ];
				cascadeCenter = ( cascade.x + cascade.y ) / 2.0;
				closestEdge = linearDepth < cascadeCenter ? cascade.x : cascade.y;
				margin = 0.25 * pow( closestEdge, 2.0 );
				csmx = cascade.x - margin / 2.0;
				csmy = cascade.y + margin / 2.0;
				if( linearDepth >= csmx && ( linearDepth < csmy || UNROLLED_LOOP_INDEX == CSM_CASCADES - 1 ) ) {

					float dist = min( linearDepth - csmx, csmy - linearDepth );
					float ratio = clamp( dist / margin, 0.0, 1.0 );

					vec3 prevColor = directLight.color;
					directionalLightShadow = directionalLightShadows[ i ];
					directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;

					bool shouldFadeLastCascade = UNROLLED_LOOP_INDEX == CSM_CASCADES - 1 && linearDepth > cascadeCenter;
					directLight.color = mix( prevColor, directLight.color, shouldFadeLastCascade ? ratio : 1.0 );

					ReflectedLight prevLight = reflectedLight;
					RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

					bool shouldBlend = UNROLLED_LOOP_INDEX != CSM_CASCADES - 1 || UNROLLED_LOOP_INDEX == CSM_CASCADES - 1 && linearDepth < cascadeCenter;
					float blendRatio = shouldBlend ? ratio : 1.0;

					reflectedLight.directDiffuse = mix( prevLight.directDiffuse, reflectedLight.directDiffuse, blendRatio );
					reflectedLight.directSpecular = mix( prevLight.directSpecular, reflectedLight.directSpecular, blendRatio );
					reflectedLight.indirectDiffuse = mix( prevLight.indirectDiffuse, reflectedLight.indirectDiffuse, blendRatio );
					reflectedLight.indirectSpecular = mix( prevLight.indirectSpecular, reflectedLight.indirectSpecular, blendRatio );

				}
			#endif

		}
		#pragma unroll_loop_end
	#elif defined (USE_SHADOWMAP)

		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

			directionalLight = directionalLights[ i ];
			getDirectionalLightInfo( directionalLight, directLight );

			#if ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )

				directionalLightShadow = directionalLightShadows[ i ];
				if(linearDepth >= CSM_cascades[UNROLLED_LOOP_INDEX].x && linearDepth < CSM_cascades[UNROLLED_LOOP_INDEX].y) directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;

				if(linearDepth >= CSM_cascades[UNROLLED_LOOP_INDEX].x && (linearDepth < CSM_cascades[UNROLLED_LOOP_INDEX].y || UNROLLED_LOOP_INDEX == CSM_CASCADES - 1)) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

			#endif

		}
		#pragma unroll_loop_end

	#elif ( NUM_DIR_LIGHT_SHADOWS > 0 )
		// note: no loop here - all CSM lights are in fact one light only
		getDirectionalLightInfo( directionalLights[0], directLight );
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	#endif

	#if ( NUM_DIR_LIGHTS > NUM_DIR_LIGHT_SHADOWS)
		// compute the lights not casting shadows (if any)

		#pragma unroll_loop_start
		for ( int i = NUM_DIR_LIGHT_SHADOWS; i < NUM_DIR_LIGHTS; i ++ ) {

			directionalLight = directionalLights[ i ];

			getDirectionalLightInfo( directionalLight, directLight );

			RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

		}
		#pragma unroll_loop_end

	#endif

#endif


#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( USE_CSM ) && !defined( CSM_CASCADES )

	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

		directionalLight = directionalLights[ i ];

		getDirectionalLightInfo( directionalLight, directLight );

		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif

		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )

	RectAreaLight rectAreaLight;

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {

		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if defined( RE_IndirectDiffuse )

	vec3 iblIrradiance = vec3( 0.0 );

	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );

	#if defined( USE_LIGHT_PROBES )

		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );

	#endif

	#if ( NUM_HEMI_LIGHTS > 0 )

		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {

			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );

		}
		#pragma unroll_loop_end

	#endif

#endif

#if defined( RE_IndirectSpecular )

	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );

#endif
`,lights_pars_begin:`
#if defined( USE_CSM ) && defined( CSM_CASCADES )
uniform vec2 CSM_cascades[CSM_CASCADES];
uniform float cameraNear;
uniform float shadowFar;
#endif
	`+jt.lights_pars_begin};var U_=new Gt,I0=new Xh({webGL:!0}),ts=new L,uT=new L,qh=new fn,L0=[],P0=[],D0=new Gt,B_=new Gt,fT=new L(0,1,0),kd=class{constructor(t){this.camera=t.camera,this.parent=t.parent,this.cascades=t.cascades||3,this.maxFar=t.maxFar||1e5,this.mode=t.mode||"practical",this.shadowMapSize=t.shadowMapSize||2048,this.shadowBias=t.shadowBias||1e-6,this.lightDirection=t.lightDirection||new L(1,-1,1).normalize(),this.lightIntensity=t.lightIntensity||3,this.lightNear=t.lightNear||1,this.lightFar=t.lightFar||2e3,this.lightMargin=t.lightMargin||200,this.customSplitsCallback=t.customSplitsCallback,this.fade=!1,this.mainFrustum=new Xh({webGL:!0}),this.frustums=[],this.breaks=[],this.lights=[],this.shaders=new Map,this._createLights(),this.updateFrustums(),this._injectInclude()}_createLights(){for(let t=0;t<this.cascades;t++){let e=new mo(16777215,this.lightIntensity);e.castShadow=!0,e.shadow.mapSize.width=this.shadowMapSize,e.shadow.mapSize.height=this.shadowMapSize,e.shadow.camera.near=this.lightNear,e.shadow.camera.far=this.lightFar,e.shadow.bias=this.shadowBias,this.parent.add(e),this.parent.add(e.target),this.lights.push(e)}}_initCascades(){let t=this.camera;t.updateProjectionMatrix(),this.mainFrustum.setFromProjectionMatrix(t.projectionMatrix,this.maxFar),this.mainFrustum.split(this.breaks,this.frustums)}_updateShadowBounds(){let t=this.frustums;for(let e=0;e<t.length;e++){let r=this.lights[e].shadow.camera,s=this.frustums[e],o=s.vertices.near,a=s.vertices.far,l=a[0],c;l.distanceTo(a[2])>l.distanceTo(o[2])?c=a[2]:c=o[2];let h=l.distanceTo(c);if(this.fade){let u=this.camera,f=Math.max(u.far,this.maxFar),d=s.vertices.far[0].z/(f-u.near),p=.25*Math.pow(d,2)*(f-u.near);h+=p}r.left=-h/2,r.right=h/2,r.top=h/2,r.bottom=-h/2,r.updateProjectionMatrix()}}_getBreaks(){let t=this.camera,e=Math.min(t.far,this.maxFar);switch(this.breaks.length=0,this.mode){case"uniform":n(this.cascades,t.near,e,this.breaks);break;case"logarithmic":r(this.cascades,t.near,e,this.breaks);break;case"practical":s(this.cascades,t.near,e,.5,this.breaks);break;case"custom":this.customSplitsCallback===void 0&&console.error("CSM: Custom split scheme callback not defined."),this.customSplitsCallback(this.cascades,t.near,e,this.breaks);break}function n(o,a,l,c){for(let h=1;h<o;h++)c.push((a+(l-a)*h/o)/l);c.push(1)}function r(o,a,l,c){for(let h=1;h<o;h++)c.push(a*(l/a)**(h/o)/l);c.push(1)}function s(o,a,l,c,h){L0.length=0,P0.length=0,r(o,a,l,P0),n(o,a,l,L0);for(let u=1;u<o;u++)h.push(Rd.lerp(L0[u-1],P0[u-1],c));h.push(1)}}update(){let t=this.camera,e=this.frustums;D0.lookAt(uT,this.lightDirection,fT),B_.copy(D0).invert();for(let n=0;n<e.length;n++){let r=this.lights[n],s=r.shadow.camera,o=(s.right-s.left)/this.shadowMapSize,a=(s.top-s.bottom)/this.shadowMapSize;U_.multiplyMatrices(B_,t.matrixWorld),e[n].toSpace(U_,I0);let l=I0.vertices.near,c=I0.vertices.far;qh.makeEmpty();for(let h=0;h<4;h++)qh.expandByPoint(l[h]),qh.expandByPoint(c[h]);qh.getCenter(ts),ts.z=qh.max.z+this.lightMargin,ts.x=Math.floor(ts.x/o)*o,ts.y=Math.floor(ts.y/a)*a,ts.applyMatrix4(D0),r.position.copy(ts),r.target.position.copy(ts),r.target.position.x+=this.lightDirection.x,r.target.position.y+=this.lightDirection.y,r.target.position.z+=this.lightDirection.z}}_injectInclude(){jt.lights_fragment_begin=C0.lights_fragment_begin,jt.lights_pars_begin=C0.lights_pars_begin}setupMaterial(t){t.defines=t.defines||{},t.defines.USE_CSM=1,t.defines.CSM_CASCADES=this.cascades,this.fade&&(t.defines.CSM_FADE="");let e=[],n=this,r=this.shaders;t.onBeforeCompile=function(s){let o=Math.min(n.camera.far,n.maxFar);n._getExtendedBreaks(e),s.uniforms.CSM_cascades={value:e},s.uniforms.cameraNear={value:n.camera.near},s.uniforms.shadowFar={value:o},r.set(t,s)},r.set(t,null)}_updateUniforms(){let t=Math.min(this.camera.far,this.maxFar);this.shaders.forEach(function(n,r){if(n!==null){let s=n.uniforms;this._getExtendedBreaks(s.CSM_cascades.value),s.cameraNear.value=this.camera.near,s.shadowFar.value=t}!this.fade&&"CSM_FADE"in r.defines?(delete r.defines.CSM_FADE,r.needsUpdate=!0):this.fade&&!("CSM_FADE"in r.defines)&&(r.defines.CSM_FADE="",r.needsUpdate=!0)},this)}_getExtendedBreaks(t){for(;t.length<this.breaks.length;)t.push(new et);t.length=this.breaks.length;for(let e=0;e<this.cascades;e++){let n=this.breaks[e],r=this.breaks[e-1]||0;t[e].x=r,t[e].y=n}}updateFrustums(){this._getBreaks(),this._initCascades(),this._updateShadowBounds(),this._updateUniforms()}remove(){for(let t=0;t<this.lights.length;t++)this.parent.remove(this.lights[t].target),this.parent.remove(this.lights[t])}dispose(){let t=this.shaders;t.forEach(function(e,n){delete n.onBeforeCompile,delete n.defines.USE_CSM,delete n.defines.CSM_CASCADES,delete n.defines.CSM_FADE,e!==null&&(delete e.uniforms.CSM_cascades,delete e.uniforms.cameraNear,delete e.uniforms.shadowFar),n.needsUpdate=!0}),t.clear()}};var Re={sunDir:{value:new L(0,1,0)},sunScatter:{value:new ot(1,.9,.7)},time:{value:0},night:{value:0},cloudW:{value:null},cloudN:{value:null},cloudOff:{value:new et},cloudCov:{value:0},cloudBase:{value:1500},cloudTop:{value:3300}};jt.fog_pars_vertex=`
#ifdef USE_FOG
  varying vec3 vFogWorld;
#endif`;jt.fog_vertex=`
#ifdef USE_FOG
  vFogWorld = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz );
#endif`;jt.fog_pars_fragment=`
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying vec3 vFogWorld;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  uniform vec3 uFogSun;
  uniform vec3 uFogSunCol;
#endif`;jt.fog_fragment=`
#ifdef USE_FOG
  {
    vec3 fogRay = vFogWorld - cameraPosition;
    float fogDist = length( fogRay );
    #ifdef FOG_EXP2
      float fogDens = fogDensity, fogH = 1400.0;
    #else
      float fogDens = fogNear, fogH = fogFar;
    #endif
    float fh0 = max( cameraPosition.y, 0.0 ), fh1 = max( vFogWorld.y, 0.0 ), fdh = fh1 - fh0;
    float fe0 = exp( - fh0 / fogH );
    float fAvg = abs( fdh ) > 0.5 ? fogDens * fogH * ( fe0 - exp( - fh1 / fogH ) ) / fdh : fogDens * fe0;
    float fogFactor = 1.0 - exp( - max( fAvg, 0.0 ) * fogDist );
    vec3 fogDir = fogRay / max( fogDist, 1e-3 );
    float fSun = pow( max( dot( fogDir, uFogSun ), 0.0 ), 6.0 );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, uFogSunCol, fSun ), fogFactor );
  }
#endif`;var N0=null,O_=new Set;function z_(i){N0=i;for(let t of O_)k_(t)}function k_(i){if(!N0||i.userData.csmDone)return;let t=i.onBeforeCompile;N0.setupMaterial(i);let e=i.onBeforeCompile;i.onBeforeCompile=(n,r)=>{e.call(i,n,r),t.call(i,n,r)},i.userData.csmDone=!0,i.needsUpdate=!0}function Be(i,t=null,e=""){i.onBeforeCompile=(r,s)=>{r.uniforms.uFogSun=Re.sunDir,r.uniforms.uFogSunCol=Re.sunScatter,r.uniforms.uCloudW=Re.cloudW,r.uniforms.uCloudN=Re.cloudN,r.uniforms.uCloudOff=Re.cloudOff,r.uniforms.uCloudCov=Re.cloudCov,r.uniforms.uCloudBase=Re.cloudBase,r.uniforms.uCloudTop=Re.cloudTop,t&&t(r,s)};let n="reg:"+(e||(t?"hook"+ ++dT:"plain"));return i.customProgramCacheKey=()=>n,O_.add(i),k_(i),i}var dT=0;function ll(i,t,e,{srgb:n=!0,repeat:r=!0,aniso:s=!0,flipY:o=!0}={}){let a=document.createElement("canvas");a.width=i,a.height=t,e(a.getContext("2d"),i,t);let l=new En(a);return r&&(l.wrapS=l.wrapT=_n),l.colorSpace=n?Pe:dn,s&&(l.anisotropy=zn),l.flipY=o,l.userData.canvas=a,l}function H_(i,t=2){let e=i.width,n=i.height,r=i.getContext("2d").getImageData(0,0,e,n).data,s=document.createElement("canvas");s.width=e,s.height=n;let o=s.getContext("2d"),a=o.createImageData(e,n),l=a.data,c=(h,u)=>r[((u+n)%n*e+(h+e)%e)*4];for(let h=0;h<n;h++)for(let u=0;u<e;u++){let f=(c(u+1,h)-c(u-1,h))/255*t,d=(c(u,h+1)-c(u,h-1))/255*t,p=Math.hypot(f,d,1),v=(h*e+u)*4;l[v]=(-f/p*.5+.5)*255,l[v+1]=(d/p*.5+.5)*255,l[v+2]=(1/p*.5+.5)*255,l[v+3]=255}return o.putImageData(a,0,0),s}function G_(i,{srgb:t=!1,repeat:e=!0}={}){let n=new En(i);return e&&(n.wrapS=n.wrapT=_n),n.colorSpace=t?Pe:dn,n.anisotropy=zn,n}var pT=`
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoiseP(vec2 p, float per){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  float a = h21(mod(i, per)), b = h21(mod(i + vec2(1, 0), per)), c = h21(mod(i + vec2(0, 1), per)), d = h21(mod(i + vec2(1, 1), per));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }
float gnoiseP(vec2 p, float per){ vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G(o) (dot(h22(mod(i + o, per)) * 2. - 1., f - o))
  float n = mix(mix(G(vec2(0,0)), G(vec2(1,0)), u.x), mix(G(vec2(0,1)), G(vec2(1,1)), u.x), u.y);
  #undef G
  return n * .5 + .5; }
float fbmP(vec2 p, float per, int oct){ float a = 0., w = .5, t = 0.; for (int i = 0; i < 8; i++){ if (i >= oct) break; a += w * gnoiseP(p, per); t += w; p *= 2.; per *= 2.; w *= .5; } return a / t; }
float worleyP(vec2 p, float per){ vec2 i = floor(p), f = fract(p); float d = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 o = vec2(x, y); vec2 r = o + h22(mod(i + o, per)) - f; d = min(d, dot(r, r)); }
  return sqrt(d); }
vec2 worley2P(vec2 p, float per){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 o = vec2(x, y); vec2 r = o + h22(mod(i + o, per)) - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(vec2(d1, d2)); }
`,F0=new or,V_=new Wi(-1,1,1,-1,0,1),Hd=new It(new Li(2,2));F0.add(Hd);Hd.frustumCulled=!1;function W_(i,t={}){return new Ae({uniforms:{uLayer:{value:0},...t},vertexShader:"varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",fragmentShader:`precision highp float; varying vec2 vUv; uniform float uLayer;
${pT}
${i}
void main(){ gl_FragColor = bake(vUv); }`,depthTest:!1,depthWrite:!1})}function X_(i,t){let e=fe.getRenderTarget(),n=fe.autoClear;fe.autoClear=!1,t(),fe.setRenderTarget(e),fe.autoClear=n}function Yi(i,t,{srgb:e=!1,uniforms:n={},type:r=An,readback:s=!1}={}){let o=new ze(i,i,{type:r,depthBuffer:!1,generateMipmaps:!0,minFilter:Nn,magFilter:be,wrapS:_n,wrapT:_n});o.texture.colorSpace=e?Pe:dn,o.texture.anisotropy=zn;let a=W_(t,n);return Hd.material=a,X_(o,()=>{if(fe.setRenderTarget(o),fe.render(F0,V_),s){let l=new Uint8Array(i*i*4);fe.readRenderTargetPixels(o,0,0,i,i,l),o.texture.userData.pixels=l,o.texture.userData.size=i}}),a.dispose(),o.texture}function U0(i,t,e,{srgb:n=!1,uniforms:r={}}={}){let s=new ma(i,i,t,{depthBuffer:!1,generateMipmaps:!0,minFilter:Nn,magFilter:be}),o=s.texture;o.wrapS=o.wrapT=_n,o.colorSpace=n?Pe:dn,o.anisotropy=zn;let a=W_(e,r);Hd.material=a,o.generateMipmaps=!1,X_(s,()=>{for(let l=0;l<t;l++)a.uniforms.uLayer.value=l,fe.setRenderTarget(s,l),fe.render(F0,V_)}),fe.setRenderTarget(null);{let l=fe.getContext(),c=fe.state;c.bindTexture(l.TEXTURE_2D_ARRAY,fe.properties.get(o).__webglTexture),l.generateMipmap(l.TEXTURE_2D_ARRAY),c.unbindTexture()}return o.generateMipmaps=!0,a.dispose(),o}var Yh=96,mT=`
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float perlin3(vec3 p, float per){ vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.); float n[8];
  for (int k = 0; k < 8; k++){ vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 g = h33(mod(i + o, per)) * 2. - 1.; n[k] = dot(g, f - o); }
  return mix(mix(mix(n[0], n[1], u.x), mix(n[2], n[3], u.x), u.y), mix(mix(n[4], n[5], u.x), mix(n[6], n[7], u.x), u.y), u.z) * .5 + .5; }
float worley3(vec3 p, float per){ vec3 i = floor(p), f = fract(p); float d = 8.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec3 o = vec3(x, y, z); vec3 r = o + h33(mod(i + o, per)) - f; d = min(d, dot(r, r)); }
  return 1. - sqrt(d); }
float wfbm(vec3 p, float per){ return worley3(p, per) * .625 + worley3(p * 2., per * 2.) * .25 + worley3(p * 4., per * 4.) * .125; }
float pfbm(vec3 p, float per){ float a = 0., w = .5, t = 0.; for (int k = 0; k < 4; k++){ a += w * perlin3(p, per); t += w; p *= 2.; per *= 2.; w *= .5; } return a / t; }
`;function gT(){let i=new ga(Yh,Yh,Yh,{depthBuffer:!1,generateMipmaps:!1,minFilter:be,magFilter:be}),t=i.texture;t.wrapS=t.wrapT=t.wrapR=_n;let e=new Ae({uniforms:{uZ:{value:0}},vertexShader:"varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",fragmentShader:`precision highp float; varying vec2 vUv; uniform float uZ;
${mT}
void main(){
      vec3 p = vec3(vUv, uZ);
      float pw = pfbm(p * 4., 4.), w = wfbm(p * 4., 4.);
      float base = clamp(pw - (1. - w) * .55, 0., 1.) * 1.35;               // Perlin-Worley
      gl_FragColor = vec4(base, wfbm(p * 6., 6.), wfbm(p * 12., 12.), wfbm(p * 20., 20.)); }`,depthTest:!1,depthWrite:!1}),n=new qi(e),r=fe.getRenderTarget();for(let s=0;s<Yh;s++)e.uniforms.uZ.value=(s+.5)/Yh,fe.setRenderTarget(i,s),n.render(fe);return fe.setRenderTarget(r),e.dispose(),n.dispose(),t}var Ge={enabled:!0,coverage:.42,base:1500,top:3300,wind:new et(9,3),offset:new et,pass:null},$h={clear:0,few:.28,scattered:.42,broken:.6,overcast:.85},B0=class extends fi{constructor(){super(),this.needsSwap=!0;let t=Yi(512,`vec4 bake(vec2 uv){ float c = fbmP(uv * 5., 5., 5); float d = fbmP(uv * 13. + 3.7, 13., 4); float h = fbmP(uv * 3. + 9.1, 3., 3);
      return vec4(clamp((c - .38) * 2.2 + (d - .5) * .7, 0., 1.), h, d, 1.); }`);t.wrapS=t.wrapT=_n;let e=gT();this.rt=new ze(4,4,{type:ln,depthBuffer:!1}),this.u={tDepth:{value:null},tNoise:{value:e},tWeather:{value:t},uInvProj:{value:new Gt},uCamWorld:{value:new Gt},uCamPos:{value:new L},uLogFar:{value:1},uBase:{value:Ge.base},uTop:{value:Ge.top},uCoverage:{value:Ge.coverage},uOffset:{value:Ge.offset},uSunDir:Re.sunDir,uSunCol:{value:new ot},uAmbTop:{value:new ot},uAmbBot:{value:new ot},uFogCol:{value:new ot},uFogDens:{value:3e-5},uFogH:{value:1500},uSteps:{value:48},uFrame:{value:0},uRes:{value:new et}},this.march=new qi(new Ae({uniforms:this.u,depthTest:!1,depthWrite:!1,vertexShader:"varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",fragmentShader:`
precision highp float; precision highp sampler3D;
varying vec2 vUv;
uniform sampler2D tDepth, tWeather; uniform sampler3D tNoise;
uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos, uSunDir, uSunCol, uAmbTop, uAmbBot, uFogCol;
uniform float uLogFar, uBase, uTop, uCoverage, uFogDens, uFogH, uSteps, uFrame; uniform vec2 uOffset, uRes;
float remap(float v, float a, float b, float c, float d){ return c + (v - a) / max(b - a, 1e-4) * (d - c); }
float hg(float c, float g){ float g2 = g * g; return (1. - g2) / (4. * 3.14159 * pow(1. + g2 - 2. * g * c, 1.5)); }
float density(vec3 p, bool detail){
  float h = (p.y - uBase) / (uTop - uBase); if (h < 0. || h > 1.) return 0.;
  vec4 w = texture(tWeather, (p.xz + uOffset) / 36000.);
  float cov = clamp(uCoverage + (w.r - .32) * .8, 0., 1.);
  if (cov < .002) return 0.;
  float topH = mix(.4, 1., w.g * w.g);                                       // some clouds tower higher than others
  float grad = smoothstep(0., .08, h) * (1. - smoothstep(topH * .5, topH, h));
  vec4 n = texture(tNoise, (p + vec3(uOffset.x, 0., uOffset.y) * .3) / 3800.);
  float s = n.r * .7 + (n.g * .625 + n.b * .25 + n.a * .125) * .3;
  float d = clamp((s * mix(.55, 1., grad) - (1. - cov) * .85) / .16, 0., 1.) * grad;
  if (detail && d > 0.) { vec4 m = texture(tNoise, p / 900. + vec3(.3, .1, .7)); float e = m.g * .625 + m.b * .25 + m.a * .125; d = clamp(remap(d, e * .28 * (1. - h * .5), 1., 0., 1.), 0., 1.); }
  return d;
}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  float dz = texture(tDepth, vUv).r;
  vec4 v = uInvProj * vec4(vUv * 2. - 1., 1., 1.); vec3 dv = normalize(v.xyz / v.w);
  vec3 dir = normalize((uCamWorld * vec4(dv, 0.)).xyz);
  float viewZ = dz >= .99999 ? 1e9 : exp2(dz * uLogFar) - 1.;
  float sceneT = viewZ / max(1e-4, -dv.z);
  // intersect the cloud slab
  float t0, t1;
  if (abs(dir.y) < 1e-4) { if (uCamPos.y < uBase || uCamPos.y > uTop) { gl_FragColor = vec4(0., 0., 0., 1.); return; } t0 = 0.; t1 = 60000.; }
  else { float a = (uBase - uCamPos.y) / dir.y, b = (uTop - uCamPos.y) / dir.y; t0 = max(0., min(a, b)); t1 = max(a, b); }
  t1 = min(t1, min(sceneT, 90000.)); if (t1 <= t0) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
  float len = min(t1 - t0, 30000.), steps = uSteps, dt = len / steps;
  float jit = ign(gl_FragCoord.xy + uFrame * 5.588238);
  float T = 1., mu = dot(dir, uSunDir), ph = mix(hg(mu, .75), hg(mu, -.25), .35) * 3.;
  vec3 L = vec3(0.); float tSum = 0., wSum = 0.;
  for (int i = 0; i < 96; i++) {
    if (float(i) >= steps || T < .02) break;
    float t = t0 + (float(i) + jit) * dt; vec3 p = uCamPos + dir * t;
    float d = density(p, t < 12000.);
    if (d > .002) {
      float sig = d * .045;
      // light march toward the sun
      float od = 0.; for (int k = 1; k <= 5; k++) { float s = float(k * k) * 42.; od += density(p + uSunDir * s, false) * (float(k * 2 - 1) * 42.); }
      float sunT = exp(-od * .045 * .9), powder = 1. - exp(-od * .045 * 2.);
      float h = clamp((p.y - uBase) / (uTop - uBase), 0., 1.);
      vec3 S = uSunCol * sunT * (ph * mix(1., powder, .6) * 2.2) + mix(uAmbBot, uAmbTop, h) * (.7 + .3 * h);
      float a = exp(-sig * dt);
      L += T * S * (1. - a); tSum += t * T * (1. - a); wSum += T * (1. - a); T *= a;
    }
  }
  // aerial perspective between the camera and the cloud
  if (wSum > 0.) { float tm = tSum / wSum; vec3 pm = uCamPos + dir * tm;
    float h0 = max(uCamPos.y, 0.), h1 = max(pm.y, 0.), dh = h1 - h0, e0 = exp(-h0 / uFogH);
    float avg = abs(dh) > .5 ? uFogDens * uFogH * (e0 - exp(-h1 / uFogH)) / dh : uFogDens * e0;
    float f = 1. - exp(-avg * tm); L = mix(L, uFogCol * (1. - T), f); }
  gl_FragColor = vec4(L, T);
}`})),this.comp=new qi(new Ae({uniforms:{tScene:{value:null},tCloud:{value:this.rt.texture},uTexel:{value:new et}},depthTest:!1,depthWrite:!1,vertexShader:"varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",fragmentShader:`uniform sampler2D tScene, tCloud; uniform vec2 uTexel; varying vec2 vUv;
        void main(){ vec4 s = texture2D(tScene, vUv), c = vec4(0.); float w = 0.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); c += texture2D(tCloud, vUv + vec2(x, y) * uTexel * 1.2) * k; w += k; }
          c /= w;
          // never let a NaN / Inf pixel reach the bloom chain, where it would spread into black blotches
          if (!(s.r == s.r && s.g == s.g && s.b == s.b)) s.rgb = vec3(0.); if (!(c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a)) c = vec4(0., 0., 0., 1.);
          gl_FragColor = vec4(min(s.rgb * clamp(c.a, 0., 1.) + max(c.rgb, 0.), vec3(6e4)), 1.); }`}))}setSize(t,e){let n=we.cloudRes[we.level];this.rt.setSize(Math.max(4,Math.round(t*n)),Math.max(4,Math.round(e*n))),this.u.uRes.value.set(this.rt.width,this.rt.height),this.comp.material.uniforms.uTexel.value.set(1/this.rt.width,1/this.rt.height)}render(t,e,n){let r=this.u;!Ge.enabled||Ge.coverage<=.01?this.clearCloud(t):(r.tDepth.value=n.depthTexture,r.uInvProj.value.copy(ce.projectionMatrixInverse),r.uCamWorld.value.copy(ce.matrixWorld),r.uCamPos.value.copy(ce.position),r.uLogFar.value=Math.log2(ce.far+1),r.uCoverage.value=Ge.coverage,r.uBase.value=Ge.base,r.uTop.value=Ge.top,r.uSteps.value=we.cloudSteps[we.level],r.uFrame.value=(r.uFrame.value+1)%64,t.setRenderTarget(this.rt),this.march.render(t)),this.comp.material.uniforms.tScene.value=n.texture,t.setRenderTarget(this.renderToScreen?null:e),this.comp.render(t)}clearCloud(t){t.setRenderTarget(this.rt),t.setClearColor(0,1),t.clear(!0,!1,!1),t.setClearColor(0,0)}};function q_(i,t,e,n,r,s,o){if(!Ge.pass)return;let a=Ge.pass.u;a.uSunCol.value.copy(i).multiplyScalar(t),a.uAmbTop.value.copy(e),a.uAmbBot.value.copy(n),a.uFogCol.value.copy(r),a.uFogDens.value=s,a.uFogH.value=o}function Y_(i){Ge.offset.addScaledVector(Ge.wind,i),Re.cloudOff.value.copy(Ge.offset),Re.cloudCov.value=Ge.enabled?Ge.coverage:0,Re.cloudBase.value=Ge.base,Re.cloudTop.value=Ge.top}function $_(){return Ge.pass=new B0,N_(Ge.pass),Re.cloudW.value=Ge.pass.u.tWeather.value,Re.cloudN.value=Ge.pass.u.tNoise.value,Ge}var Zt={time:15.5,day:1,night:0,dusk:0,sunEl:0,sunDir:new L(0,1,0),moonDir:new L,turbidity:2.6,envStamp:-1},As={rayleigh:1.35,mie:.0042,g:.8,scale:.045},xT=[5804542996261093e-21,13562911419845635e-21,30265902468824876e-21],vT=[18399918514433978e-2,27798023919660528e-2,40790479543861094e-2];function _T(i){return 1e3*Math.max(0,1-Math.exp(-((1.6580627893946132-Math.acos(pi(i,-1,1)))/1.5)))}function J_(i){let t=.2*i*1e-17;return{R:xT.map(e=>e*As.rayleigh),M:vT.map(e=>.434*t*e*As.mie)}}function Gd(i,t,e,n=new ot){let{R:r,M:s}=J_(e),o=_T(t.y),a=Math.acos(Math.max(0,i.y)),l=1/(Math.cos(a)+.15*Math.pow(93.885-a/wn,-1.253)),c=8400*l,h=1250*l,u=i.dot(t),f=.05968310365946075*(1+Math.pow(u*.5+.5,2)),d=As.g,p=.07957747154594767*(1-d*d)/Math.pow(1-2*d*u+d*d,1.5),v=pi(Math.pow(1-t.y,5),0,1),g=[0,0,0];for(let m=0;m<3;m++){let w=Math.exp(-(r[m]*c+s[m]*h)),M=(r[m]*f+s[m]*p)/(r[m]+s[m]),_=Math.pow(o*M*(1-w),1.5);_*=pr(1,Math.pow(o*M*w,.5),v),g[m]=((_+.1*w)*.04+[0,3e-4,75e-5][m])*As.scale}return n.setRGB(g[0],g[1],g[2],Gr)}function yT(i,t){let{R:e,M:n}=J_(t),r=Math.acos(pi(i.y,.001,1)),s=1/(Math.cos(r)+.15*Math.pow(Math.max(93.885-r/wn,.01),-1.253));return[0,1,2].map(o=>Math.exp(-(e[o]*8400*s+n[o]*1250*s)))}var Jh=new Ae({name:"Sky",side:Tn,depthWrite:!1,depthTest:!1,fog:!1,uniforms:{sunDir:{value:Zt.sunDir},moonDir:{value:Zt.moonDir},turbidity:{value:Zt.turbidity},rayleigh:{value:As.rayleigh},mieCoefficient:{value:As.mie},mieDirectionalG:{value:As.g},night:{value:0},time:{value:0},skyScale:{value:As.scale}},vertexShader:`
    uniform vec3 sunDir; uniform float rayleigh, turbidity, mieCoefficient;
    varying vec3 vDir; varying vec3 vBetaR, vBetaM; varying float vSunE;
    const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
    const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
    void main() {
      vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position.z = gl_Position.w * 0.99999;
      float zc = clamp(sunDir.y, -1.0, 1.0);
      vSunE = 1000.0 * max(0.0, 1.0 - exp(-((1.6580627893946132 - acos(zc)) / 1.5)));
      vBetaR = totalRayleigh * rayleigh;
      vBetaM = 0.434 * (0.2 * turbidity * 10E-18) * MieConst * mieCoefficient;
    }`,fragmentShader:`
    uniform vec3 sunDir, moonDir; uniform float mieDirectionalG, night, time, skyScale;
    varying vec3 vDir; varying vec3 vBetaR, vBetaM; varying float vSunE;
    const float pi = 3.141592653589793;
    float hash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    vec3 stars(vec3 d) {
      vec3 a = abs(d); vec2 uv; float face;
      if (a.x > a.y && a.x > a.z) { uv = d.zy / a.x; face = sign(d.x); } else if (a.y > a.z) { uv = d.xz / a.y; face = 2.0 + sign(d.y); } else { uv = d.xy / a.z; face = 4.0 + sign(d.z); }
      vec2 g = uv * 260.0, c = floor(g), f = fract(g) - 0.5;
      float h = hash(vec3(c, face));
      if (h < 0.965) return vec3(0.0);
      vec2 o = vec2(hash(vec3(c, face + 7.0)), hash(vec3(c, face + 13.0))) - 0.5;
      float r = length(f - o * 0.7), m = pow((h - 0.965) / 0.035, 3.0);
      float tw = 0.75 + 0.25 * sin(time * (2.0 + 9.0 * h) + h * 60.0);
      vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.7), hash(vec3(c, face + 3.0)));
      return tint * m * tw * exp(-r * r * 90.0) * 1.6;
    }
    void main() {
      vec3 d = normalize(vDir);
      float zen = acos(max(0.0, d.y));
      float inv = 1.0 / (cos(zen) + 0.15 * pow(93.885 - zen * 180.0 / pi, -1.253));
      vec3 Fex = exp(-(vBetaR * 8.4E3 * inv + vBetaM * 1.25E3 * inv));
      float ct = dot(d, sunDir);
      float rPh = 0.05968310365946075 * (1.0 + pow(ct * 0.5 + 0.5, 2.0));
      float g = mieDirectionalG, g2 = g * g;
      float mPh = 0.07957747154594767 * (1.0 - g2) / pow(1.0 - 2.0 * g * ct + g2, 1.5);
      vec3 ratio = (vBetaR * rPh + vBetaM * mPh) / (vBetaR + vBetaM);
      vec3 Lin = pow(vSunE * ratio * (1.0 - Fex), vec3(1.5));
      Lin *= mix(vec3(1.0), pow(vSunE * ratio * Fex, vec3(0.5)), clamp(pow(1.0 - sunDir.y, 5.0), 0.0, 1.0));
      vec3 col = (Lin + 0.1 * Fex) * 0.04 + vec3(0.0, 0.0003, 0.00075);
      // sun disc (with limb darkening) and a soft corona
      float disc = smoothstep(0.999955, 0.99998, ct);
      col += disc * vSunE * Fex * 0.35 * (0.6 + 0.4 * smoothstep(0.999955, 1.0, ct));
      // night: deep blue sky glow, stars, moon
      float up = max(d.y, 0.0);
      col += night * (vec3(0.009, 0.014, 0.03) * (1.0 - up * 0.6) + stars(d) * smoothstep(0.0, 0.12, d.y) * 0.05) / 0.045 * 0.02;
      float mc = dot(d, moonDir);
      float moon = smoothstep(0.99992, 0.99996, mc);
      col += night * (moon * vec3(0.95, 0.97, 1.0) * 0.9 + vec3(0.02, 0.025, 0.04) * pow(max(mc, 0.0), 180.0)) / 0.045 * 0.06;
      gl_FragColor = vec4(col * skyScale, 1.0);
    }`}),cl=new It(new Zn(14e4,48,24),Jh);cl.renderOrder=-1e3;cl.frustumCulled=!1;cl.matrixAutoUpdate=!1;ge.add(cl);var O0=jt.lights_fragment_begin,Ui=new kd({camera:ce,parent:ge,cascades:3,maxFar:7e3,mode:"custom",customSplitsCallback:(i,t,e,n)=>{n.push(140/e,1100/e,1)},shadowMapSize:we.shadow[0],lightDirection:new L(-1,-1,-1).normalize(),lightIntensity:3.2,lightNear:1,lightFar:16e3,lightMargin:1400,shadowBias:-6e-5});{let i=O0.indexOf("#ifdef STANDARD"),t=O0.indexOf("IncidentLight directLight;"),e=jt.lights_fragment_begin;i>0&&t>i&&!e.includes("material.dfg")&&(jt.lights_fragment_begin=e.replace("IncidentLight directLight;",O0.slice(i,t)+"IncidentLight directLight;"))}{let i=`
#ifdef USE_FOG
uniform sampler2D uCloudW; uniform highp sampler3D uCloudN; uniform vec2 uCloudOff; uniform float uCloudCov, uCloudBase, uCloudTop;
float cloudShadow(vec3 p) {
  if (uCloudCov < .01 || uFogSun.y < .02) return 1.;
  float hm = mix(uCloudBase, uCloudTop, .3); if (p.y > hm) return 1.;
  vec3 q = p + uFogSun * ((hm - p.y) / uFogSun.y);
  vec4 w = texture2D(uCloudW, (q.xz + uCloudOff) / 36000.);
  float cov = clamp(uCloudCov + (w.r - .32) * .8, 0., 1.);
  vec4 n = texture(uCloudN, (q + vec3(uCloudOff.x, 0., uCloudOff.y) * .3) / 3800.);
  float s = n.r * .7 + (n.g * .625 + n.b * .25 + n.a * .125) * .3;
  float d = clamp((s * .9 - (1. - cov) * .85) / .16, 0., 1.);
  return 1. - .78 * smoothstep(.0, .6, d);
}
#endif
`;jt.lights_pars_begin=jt.lights_pars_begin+i,jt.lights_fragment_begin=jt.lights_fragment_begin.replaceAll("getDirectionalLightInfo( directionalLight, directLight );",`getDirectionalLightInfo( directionalLight, directLight );
#ifdef USE_FOG
directLight.color *= cloudShadow( vFogWorld );
#endif`).replaceAll("getDirectionalLightInfo( directionalLights[0], directLight );",`getDirectionalLightInfo( directionalLights[0], directLight );
#ifdef USE_FOG
directLight.color *= cloudShadow( vFogWorld );
#endif`)}for(let i of Ui.lights)i.shadow.normalBias=.6,i.shadow.radius=2;Ui.lights[0].shadow.normalBias=.12;z_(Ui);var Wd=new uo(12572415,5069370,.35);ge.add(Wd);var MT=new Eo(fe),H0=new or,j_=new It(new Zn(900,32,16),Jh);j_.renderOrder=-1;H0.add(j_);{let i=new It(new Zn(880,32,16,0,Math.PI*2,Math.PI/2+.02,Math.PI/2-.02),new Pn({color:1843736,side:Tn}));H0.add(i),Zt.groundBall=i}var z0=null;function bT(){let i=MT.fromScene(H0,0,1,2e3);z0&&z0.dispose(),z0=i,ge.environment=i.texture}var Vd=45*wn,Zh=17*wn,ST=new L,Kh=new ot,k0=new ot;function Z_(i,t){let e=(i-12)*15*wn,n=-Math.cos(Zh)*Math.sin(e),r=Math.sin(Zh)*Math.cos(Vd)-Math.cos(Zh)*Math.cos(e)*Math.sin(Vd),s=Math.sin(Zh)*Math.sin(Vd)+Math.cos(Zh)*Math.cos(e)*Math.cos(Vd);return t.set(n,s,-r).normalize()}function jh(i){let t=(Zt.time%24+24)%24;Z_(t,Zt.sunDir),Z_(t+12.4,Zt.moonDir),Zt.moonDir.y=Math.abs(Zt.moonDir.y)*.5+.55,Zt.moonDir.normalize();let e=Math.asin(pi(Zt.sunDir.y,-1,1));Zt.sunEl=e,Zt.day=Jn(-4*wn,8*wn,e),Zt.night=1-Jn(-12*wn,-2*wn,e),Zt.dusk=(1-Jn(0,20*wn,e))*Jn(-8*wn,1*wn,e),Zt.turbidity=pr(3.2,2.4,Jn(0,40*wn,e)),Jh.uniforms.turbidity.value=Zt.turbidity,Jh.uniforms.night.value=Zt.night,Re.night.value=Zt.night;let n=Zt.night>.5,r=n?Zt.moonDir:Zt.sunDir;if(Ui.lightDirection.copy(r).negate(),n)for(let c of Ui.lights)c.color.setRGB(.55,.65,1),c.intensity=.085*Jn(.5,1,Zt.night),c.shadow.intensity=.6;else{let c=yT(Zt.sunDir,Zt.turbidity),h=Math.max(c[0],c[1],c[2]);Kh.setRGB(c[0]/h,c[1]/h,c[2]/h,Gr);let u=Jn(-2*wn,6*wn,e);for(let f of Ui.lights)f.color.copy(Kh),f.intensity=3.4*u*(.45+.55*h),f.shadow.intensity=1}let s=ST.set(-Zt.sunDir.x,.02,-Zt.sunDir.z).normalize();Gd(s,Zt.sunDir,Zt.turbidity,Kh);let o=new L(Zt.sunDir.x,.02,Zt.sunDir.z).normalize();Gd(o,Zt.sunDir,Zt.turbidity,k0);let a=new ot(.0016,.0024,.0042);Kh.lerp(a,Zt.night),k0.lerp(a,Zt.night),ge.fog||(ge.fog=new eo(16777215,0,1)),ge.fog.color.copy(Kh).multiplyScalar(.92),Re.sunScatter.value.copy(k0),Re.sunDir.value.copy(Zt.sunDir),ge.fog.near=pr(34e-6,44e-6,Zt.dusk),ge.fog.far=1500,Wd.color.setRGB(.55,.68,.95).multiplyScalar(pr(.05,1,Zt.day)),Wd.groundColor.setRGB(.3,.33,.24).multiplyScalar(pr(.03,1,Zt.day)),Wd.intensity=.08+.1*Zt.night,Zt.groundBall.material.color.setRGB(.09,.1,.075).multiplyScalar(pr(.02,1,Zt.day));{let c=Ui.lights[0],h=Gd(new L(0,1,0),Zt.sunDir,Zt.turbidity,new ot),u=(n?0:c.intensity*Math.max(Zt.sunDir.y,.03))+(h.r+h.g+h.b)*6;fe.toneMappingExposure=pr(pi(7.1/Math.max(u,.001),2.2,22),4.6,Zt.night)}{let c=Gd(new L(0,1,0),Zt.sunDir,Zt.turbidity,new ot).multiplyScalar(3.2);{let d=(c.r+c.g+c.b)/3;c.lerp(new ot(d,d,d),.55)}let h=new ot(.0012,.0016,.0026);c.lerp(h,Zt.night);let u=new ot(.1,.1,.09).multiplyScalar(pr(.004,.22,Zt.day)).add(c.clone().multiplyScalar(.35)),f=Ui.lights[0];q_(f.color,f.intensity,c,u,ge.fog.color,ge.fog.near,ge.fog.far)}let l=Math.round(t*6);(i||l!==Zt.envStamp)&&(Zt.envStamp=l,bT())}var K_="";function Q_(i){let t=ce.fov.toFixed(3)+","+ce.aspect.toFixed(4)+","+ce.near.toFixed(3)+","+ce.far;t!==K_&&Number.isFinite(ce.aspect)&&ce.aspect>0&&(K_=t,Ui.updateFrustums()),cl.position.copy(ce.position),cl.updateMatrix(),Jh.uniforms.time.value+=i,Re.time.value+=i,Ui.update()}function G0(i){let t=we.shadow[i];for(let e of Ui.lights)e.shadow.mapSize.x!==t&&(e.shadow.mapSize.set(t,t),e.shadow.map&&(e.shadow.map.dispose(),e.shadow.map=null))}var wT=[],t1={value:800};function hl(i,{pos:t,col:e,size:n,papi:r,seq:s},{day:o=.18,maxPx:a=48,minPx:l=2,parent:c=ge,fade:h=14e-6}={}){let u=t.length/3,f=new Pt;f.setAttribute("position",new ct(t,3)),f.setAttribute("color",new ct(e,3)),f.setAttribute("aSize",new ct(n,1)),f.setAttribute("aPapi",new ct(r||new Float32Array(u),1)),f.setAttribute("aSeq",new ct(s||new Float32Array(u).fill(-1),1));let d=new Ae({uniforms:{uNight:Re.night,uTime:Re.time,uScale:t1,uDay:{value:o}},vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float uNight, uTime, uScale, uDay; attribute vec3 color; attribute float aSize, aPapi, aSeq; varying vec3 vCol;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        float d = max(-mv.z, 1.);
        vec3 c = color;
        if (aPapi > 0.) { float ang = degrees(atan(cameraPosition.y - position.y, length(cameraPosition.xz - position.xz))); c = ang > aPapi ? vec3(5., 4.7, 4.2) : vec3(5., .2, .1); }
        float on = mix(uDay, 1., uNight);
        if (aSeq >= 0.) { float ph = fract(uTime * .5) * 60. - aSeq; on = ph > 0. && ph < 1.2 ? 2.5 : 0.; }
        else if (aSeq < -2.5) { float ph = fract(uTime * .85 + position.x * .013); on = (ph < .04 || (ph > .1 && ph < .14)) ? 3. : 0.; }
        else if (aSeq < -1.5) { float ph = fract(uTime + .3); on = ph < .12 ? 1.6 : 0.; }
        float px = aSize * uScale / d;
        gl_PointSize = clamp(px * 3., ${l.toFixed(1)}, ${a.toFixed(1)});
        vCol = c * on * clamp(px * 1.5, .1, 1.) * exp(-d * ${h.toExponential(3)});
        #include <logdepthbuf_vertex>
      }`,fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec3 vCol;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = gl_PointCoord * 2. - 1.; float r2 = dot(p, p); if (r2 > 1.) discard;
        gl_FragColor = vec4(vCol * (exp(-r2 * 7.) + .15 * exp(-r2 * 2.)), 1.);
      }`,transparent:!0,depthWrite:!1,blending:Tr}),p=new no(f,d);return p.frustumCulled=!1,p.name=i,p.renderOrder=10,p.matrixAutoUpdate=c!==ge,c.add(p),wT.push(p),p}function e1(i,t){let e=t.getDrawingBufferSize(ET).y;t1.value=e/(2*Math.tan(i.fov*Math.PI/360))}var ET=new et;var cn={cx:6e3,cz:-1500,r:27e3},qd=62e3,Qn={x0:-1600,x1:1600,z:0,w:45,heading:90,elevation:0},Rs=-190,ti={x0:-950,x1:520,z0:-560,z1:-290},je={cx:13600,cz:-3600,r:7500,pitch:150,street:22,walk:6};var V0=i=>je.r*(.82+.36*jn(Math.cos(i)*1.7+5,Math.sin(i)*1.7+9,3)),Xd=new Float32Array(1441);for(let i=0;i<=1440;i++){let t=i/1440*Math.PI*2-Math.PI;Xd[i]=Math.min(V0(t)+1100,je.r+1750)}var $i=i=>{let t=((i+Math.PI)/(Math.PI*2)%1+1)%1*1440,e=Math.floor(t),n=t-e;return Xd[e]+(Xd[Math.min(e+1,1440)]-Xd[e])*n};function W0(i,t){let e=i-je.cx,n=t-je.cz;return{d:Math.hypot(e,n),a:Math.atan2(n,e)}}var es=[{x:-5600,z:6200,r:1900,level:-1.2},{x:2600,z:-9800,r:750,level:-1.2},{x:-12500,z:-6e3,r:1100,level:-1.2}],kn={level:.3,pts:[[-9800,-3e4],[-9e3,-21e3],[-7200,-14e3],[-8600,-8e3],[-6800,-2500],[-7400,2600],[-6100,5200],[-3900,11e3],[-5200,17500],[-2600,24e3],[-3600,32e3]],half:55};kn.path=(()=>{let i=kn.pts,t=[];for(let e=0;e<i.length-1;e++){let n=i[Math.max(0,e-1)],r=i[e],s=i[e+1],o=i[Math.min(i.length-1,e+2)],a=Math.max(2,Math.ceil(Math.hypot(s[0]-r[0],s[1]-r[1])/40));for(let l=0;l<a;l++){let c=l/a,h=c*c,u=h*c,f=(d,p,v,g)=>.5*(2*p+(-d+v)*c+(2*d-5*p+4*v-g)*h+(-d+3*p-3*v+g)*u);t.push([f(n[0],r[0],s[0],o[0]),f(n[1],r[1],s[1],o[1])])}}return t.push(i[i.length-1]),t})();function X0(i,t,e){let n=1e12,r=0,s=0;for(let o=0;o<i.length-1;o++){let[a,l]=i[o],[c,h]=i[o+1],u=c-a,f=h-l,d=pi(((t-a)*u+(e-l)*f)/(u*u+f*f),0,1),p=Math.hypot(t-a-u*d,e-l-f*d);p<n&&(n=p,r=o,s=d)}return{d:n,seg:r,t:s}}function TT(i,t){let e=Math.max(0,Math.abs(i-0)-2600),n=Math.max(0,Math.abs(t+150)-1300),r=Jn(0,1800,Math.hypot(e,n)),{d:s,a:o}=W0(i,t);r*=Jn($i(o)+150,$i(o)+1500,s);for(let a of es)r*=Jn(a.r+120,a.r+900,Math.hypot(i-a.x,t-a.z));return r*=Jn(kn.half+60,kn.half+700,X0(kn.pts,i,t).d),r}function n1(i,t){let e=i-cn.cx,n=t-cn.cz,r=Math.hypot(e,n),s=Math.atan2(n,e),o=0,a=r<cn.r+2e3?TT(i,t):1;a>0&&(o+=(jn(i*21e-5+3.1,t*21e-5-7.3,4)-.47)*70*a+(jn(i*.0011,t*.0011,3)-.5)*8*a);let l=cn.r+(jn(Math.cos(s)*2.3+11,Math.sin(s)*2.3+4,3)-.5)*9e3,c=Jn(l-1500,l+9e3,r);if(c>0){let h=I_(i*75e-6+13,t*75e-6-5,6),u=jn(i*3e-5+2,t*3e-5+8,3);o+=c*(220+h*3900*(.45+u)+jn(i*6e-4,t*6e-4,4)*320)}for(let h of es){let u=Math.hypot(i-h.x,t-h.z);u<h.r+200&&(o=Math.min(o,pr(h.level-9,h.level+1.5,Jn(h.r*.55,h.r+180,u))))}return o}var xe={size:56e3,px:4096,x0:cn.cx-28e3,z0:cn.cz-28e3,forests:[],villages:[],classData:null},Ce={MEADOW:0,WHEAT:1,GREENCROP:2,SOIL:3,STUBBLE:4,URBAN:5,SAND:6,WATER:7,AIRFIELD:8},ul=i=>i/xe.size*xe.px,To=(i,t)=>[ul(i-xe.x0),ul(t-xe.z0)],AT=[["#bda25e",Ce.WHEAT,5],["#c9b47a",Ce.WHEAT,3],["#c3b184",Ce.STUBBLE,3],["#ad9660",Ce.WHEAT,2],["#5f7a3a",Ce.GREENCROP,4],["#6d8642",Ce.GREENCROP,3],["#506a33",Ce.GREENCROP,2],["#839049",Ce.GREENCROP,2],["#7a624b",Ce.SOIL,2],["#665342",Ce.SOIL,1.5],["#8a755b",Ce.SOIL,1],["#98a062",Ce.MEADOW,2],["#6b884b",Ce.MEADOW,3],["#7c9454",Ce.MEADOW,2]];function ns(i,t,e=0){if(i>Qn.x0-900-e&&i<Qn.x1+900+e&&t>ti.z0-700-e&&t<650+e)return!0;let{d:n,a:r}=W0(i,t);if(n<$i(r)+120+e)return!0;for(let s of es)if(Math.hypot(i-s.x,t-s.z)<s.r+60+e)return!0;return X0(kn.pts,i,t).d<kn.half+30+e}function Qh(i,t,e,n,r=24,s=.35){let o=[],a=i.range(0,100);for(let l=0;l<r;l++){let c=l/r*Ni,h=1+(jn(Math.cos(c)*1.3+a,Math.sin(c)*1.3-a,3)-.5)*2*s;o.push([t+Math.cos(c)*n*h,e+Math.sin(c)*n*h])}return o}function bi(i,t){i.beginPath(),t.forEach(([e,n],r)=>{let[s,o]=To(e,n);r?i.lineTo(s,o):i.moveTo(s,o)}),i.closePath()}function i1(i=()=>[]){let t=xe.px,e=new di(4711),n=document.createElement("canvas");n.width=n.height=t;let r=document.createElement("canvas");r.width=r.height=t;let s=n.getContext("2d"),o=r.getContext("2d"),a=(h,u,f)=>`rgb(${h},${Math.round((u%Math.PI+Math.PI)%Math.PI/Math.PI*255)},${f*28})`;s.fillStyle="#4f6237",s.fillRect(0,0,t,t),o.fillStyle=a(0,0,Ce.MEADOW),o.fillRect(0,0,t,t);{let u=document.createElement("canvas");u.width=u.height=256;let f=u.getContext("2d"),d=f.createImageData(256,256);for(let p=0;p<256;p++)for(let v=0;v<256;v++){let g=jn(v/24+3,p/24+9,4),m=jn(v/9+30,p/9-4,3),w=(p*256+v)*4;d.data[w]=90+g*70+m*20,d.data[w+1]=100+g*60+m*25,d.data[w+2]=60+g*40,d.data[w+3]=150}f.putImageData(d,0,0),s.globalCompositeOperation="overlay",s.imageSmoothingEnabled=!0,s.drawImage(u,0,0,t,t),s.globalCompositeOperation="source-over"}let l=[];for(let h=-27e3;h<=27e3;h+=3800)for(let u=-27e3;u<=27e3;u+=3800){let f=cn.cx+h+e.range(-1500,1500),d=cn.cz+u+e.range(-1500,1500);Math.hypot(f-cn.cx,d-cn.cz)>28500||ns(f,d,-1200)||l.push({x:f,z:d,rad:e.range(2300,3600),ang:e.range(0,Math.PI)})}e.shuffle(l);for(let h of l){s.save(),o.save();let u=Qh(e,h.x,h.z,h.rad,28,.3);bi(s,u),s.clip(),bi(o,u),o.clip();let f=Math.cos(h.ang),d=Math.sin(h.ang),p=[],v=[];for(let M=-h.rad*1.3;M<h.rad*1.3;)p.push(M),M+=e.range(220,620);for(let M=-h.rad*1.3;M<h.rad*1.3;)v.push(M),M+=e.range(140,420);let g={},m=(M,_)=>{let x=M*997+_;return g[x]||(g[x]=[e.range(-25,25),e.range(-25,25)]),g[x]},w=(M,_)=>{let[x,b]=m(M,_),S=p[M]+x,y=v[_]+b;return[h.x+S*f-y*d,h.z+S*d+y*f]};for(let M=0;M<p.length-1;M++)for(let _=0;_<v.length-1;_++){let x=[w(M,_),w(M+1,_),w(M+1,_+1),w(M,_+1)],b=(x[0][0]+x[2][0])/2,S=(x[0][1]+x[2][1])/2;if(ns(b,S,60))continue;let[y,T]=e.weighted(AT.map(U=>[U,U[2]])),A=p[M+1]-p[M]>v[_+1]-v[_]?h.ang:h.ang+Math.PI/2;bi(s,x),s.fillStyle=y,s.fill(),s.save(),bi(s,x),s.clip(),s.globalAlpha=.08,s.strokeStyle=e.chance(.5)?"#fff":"#000",s.lineWidth=2;let[P,N]=To(b,S);s.translate(P,N),s.rotate(A);for(let U=-60;U<60;U+=e.range(3,7))s.beginPath(),s.moveTo(-80,U),s.lineTo(80,U),s.stroke();s.restore(),bi(o,x),o.fillStyle=a(0,A,T),o.fill(),e.chance(.45)&&(s.strokeStyle=e.chance(.6)?"rgba(46,70,30,0.85)":"rgba(150,135,105,0.8)",s.lineWidth=e.range(.8,1.6),bi(s,x),s.stroke())}s.restore(),o.restore()}for(let h=0;h<230;h++){let u=e.range(0,Ni),f=Math.sqrt(e.f())*27500,d=cn.cx+Math.cos(u)*f,p=cn.cz+Math.sin(u)*f,v=e.chance(.15)?e.range(700,1900):e.range(90,520);if(ns(d,p,v*.6))continue;let g=Qh(e,d,p,v,22,.45);xe.forests.push({x:d,z:p,rad:v,shape:g}),bi(s,g),s.fillStyle=e.chance(.5)?"#2f4a24":"#34502a",s.fill(),s.save(),bi(s,g),s.clip(),s.globalAlpha=.25;for(let m=0;m<v/12;m++){let[w,M]=To(d+e.range(-v,v),p+e.range(-v,v));s.fillStyle=e.chance(.5)?"#1f3318":"#48653a",s.beginPath(),s.arc(w,M,e.range(1,3),0,Ni),s.fill()}s.restore(),bi(o,g),o.fillStyle=a(255,0,Ce.MEADOW),o.fill()}{let[h,u]=To(Qn.x0-700,ti.z0-500),[f,d]=To(Qn.x1+700,520),p=v=>{v.beginPath(),v.roundRect(h,u,f-h,d-u,14)};p(s),s.fillStyle="#5c6f3a",s.fill(),p(o),o.fillStyle=a(0,0,Ce.AIRFIELD),o.fill(),s.save(),p(s),s.clip();for(let v=0;v<900;v++){let g=e.range(h,f),m=e.range(u,d),w=e.range(1,6);s.fillStyle=e.pick(["rgba(92,112,58,.35)","rgba(128,132,78,.3)","rgba(78,98,50,.35)","rgba(140,138,90,.22)"]),s.beginPath(),s.arc(g,m,w,0,Ni),s.fill()}s.restore()}{let h=[];for(let u=0;u<180;u++){let f=u/180*Ni;h.push([je.cx+Math.cos(f)*($i(f)+100),je.cz+Math.sin(f)*($i(f)+100)])}bi(s,h),s.fillStyle="#8a8c84",s.fill(),bi(o,h),o.fillStyle=a(0,0,Ce.URBAN),o.fill()}for(let h=0;h<400&&xe.villages.length<16;h++){let u=e.range(0,Ni),f=e.range(5e3,24500),d=cn.cx+Math.cos(u)*f,p=cn.cz+Math.sin(u)*f;if(ns(d,p,900)||xe.villages.some(m=>Math.hypot(m.x-d,m.z-p)<4500)||xe.forests.some(m=>Math.hypot(m.x-d,m.z-p)<m.rad+300))continue;let v={x:d,z:p,r:e.range(380,650),ang:e.range(0,Math.PI)};xe.villages.push(v);let g=Qh(e,d,p,v.r,20,.3);bi(s,g),s.fillStyle="#7d8a5c",s.fill(),bi(o,g),o.fillStyle=a(0,0,Ce.MEADOW),o.fill()}let c=(h,u)=>{s.save(),s.lineJoin="round",s.lineCap="round",s.strokeStyle="#9d9072",s.fillStyle="#9d9072",h(s,u),s.fillStyle="#233a45",s.strokeStyle="#233a45",h(s,0),s.restore(),o.save(),o.lineJoin="round",o.lineCap="round",o.strokeStyle=o.fillStyle=a(0,0,Ce.SAND),h(o,u),o.strokeStyle=o.fillStyle=a(0,0,Ce.WATER),h(o,0),o.restore()};for(let h of es){let u=Qh(new di(h.x|0),h.x,h.z,h.r,40,.06);h.shape=u,c((f,d)=>{bi(f,Qh(new di(h.x|0),h.x,h.z,h.r+d,40,.06)),f.fill()},28)}c((h,u)=>{h.lineWidth=ul((kn.half+u)*2),h.beginPath(),kn.path.forEach(([f,d],p)=>{let[v,g]=To(f,d);p?h.lineTo(v,g):h.moveTo(v,g)}),h.stroke()},18);for(let h of i(xe.villages))s.strokeStyle=h.width>15?"#5b5d60":"#6e6b66",s.lineWidth=Math.max(.7,ul(h.width)),s.lineJoin="round",s.beginPath(),h.pts.forEach(([u,f],d)=>{let[p,v]=To(u,f);d?s.lineTo(p,v):s.moveTo(p,v)}),s.stroke();return xe.classData=o.getImageData(0,0,t,t).data,xe.colorCanvas=n,xe.classCanvas=r,xe}function Ao(i,t){let e=Math.floor(ul(i-xe.x0)),n=Math.floor(ul(t-xe.z0));if(!xe.classData||e<0||n<0||e>=xe.px||n>=xe.px)return{forest:0,angle:0,surf:Ce.MEADOW};let r=(n*xe.px+e)*4,s=xe.classData;return{forest:s[r]/255,angle:s[r+1]/255*Math.PI,surf:Math.round(s[r+2]/28)}}var pn={n:1024,x0:cn.cx-qd,z0:cn.cz-qd,size:qd*2,cell:0,h:null};pn.cell=pn.size/(pn.n-1);function o1(){let i=pn.n,t=new Float32Array(i*i);for(let e=0;e<i;e++){let n=pn.z0+e*pn.cell;for(let r=0;r<i;r++)t[e*i+r]=n1(pn.x0+r*pn.cell,n)}pn.h=t}function Ie(i,t){let e=pn.n,n=(i-pn.x0)/pn.cell,r=(t-pn.z0)/pn.cell;if(n<0||r<0||n>=e-1||r>=e-1)return 0;let s=Math.floor(n),o=Math.floor(r),a=n-s,l=r-o,c=pn.h,h=o*e+s;return(c[h]*(1-a)+c[h+1]*a)*(1-l)+(c[h+e]*(1-a)+c[h+e+1]*a)*l}function a1(i,t,e=new L){let n=pn.cell*.5;return e.set(Ie(i-n,t)-Ie(i+n,t),2*n,Ie(i,t-n)-Ie(i,t+n)).normalize()}var r1=`
uniform float uMode;
float hL(vec2 p, int L) {
  if (L == 0) return fbmP(p * 64., 64., 5) * .6 + (1. - worleyP(p * 90., 90.)) * .4;
  if (L == 1) return fbmP(p * 48., 48., 5) * .7 + (1. - worleyP(p * 60., 60.)) * .3;
  if (L == 2) { float r = .5 + .5 * sin(p.y * 6.2831 * 34. + fbmP(p * 20., 20., 3) * 2.); return r * .6 + fbmP(p * 128., 128., 3) * .4; }
  if (L == 3) { float r = .5 + .5 * cos(p.y * 6.2831 * 11.); float plant = smoothstep(.35, .9, r) * (.6 + .4 * fbmP(p * vec2(96., 24.), 24., 3)); return plant; }
  if (L == 4) { float r = .5 + .5 * sin(p.y * 6.2831 * 26. + fbmP(p * 8., 8., 3) * 3.); return r * .55 + (1. - worleyP(p * 40., 40.)) * .45; }
  if (L == 5) return fbmP(p * 32., 32., 6) * .6 + (1. - worleyP(p * 24., 24.)) * .4;
  if (L == 6) { vec2 w = worley2P(p * 6., 6.); float crack = smoothstep(.0, .08, w.y - w.x); return fbmP(p * 12., 12., 6) * .7 * crack + .3 * crack; }
  if (L == 7) return fbmP(p * 10., 10., 5) * .8 + fbmP(p * 80., 80., 3) * .2;
  if (L == 9) { vec2 w = worley2P(p * 9., 9.); float crown = 1. - smoothstep(.0, .62, w.x); return crown * .8 + fbmP(p * 64., 64., 3) * .2; }
  return fbmP(p * 40., 40., 4) * .5 + (1. - worleyP(p * 120., 120.)) * .5;
}
vec3 aL(vec2 p, int L) {
  float n = fbmP(p * 16., 16., 5), m = fbmP(p * 128., 128., 3), hh = hL(p, L);
  if (L == 0) return mix(vec3(.045, .075, .018), vec3(.13, .2, .045), hh) * (.85 + .3 * n);
  if (L == 1) { vec3 c = mix(vec3(.07, .09, .025), vec3(.19, .2, .06), hh); c = mix(c, vec3(.3, .26, .1), smoothstep(.55, .75, n) * .6);
    float fl = step(.965, h21(floor(p * 420.))); c = mix(c, mix(vec3(.9, .85, .4), vec3(.6, .45, .75), h21(floor(p * 420.) + 3.)), fl * .8); return c; }
  if (L == 2) return mix(vec3(.2, .14, .05), vec3(.5, .38, .14), hh) * (.85 + .3 * m);
  if (L == 3) return mix(vec3(.08, .055, .03), vec3(.06, .13, .025), hL(p, L)) * (.85 + .3 * m);
  if (L == 4) return mix(vec3(.06, .04, .025), vec3(.16, .11, .07), hh) * (.85 + .3 * n);
  if (L == 5) { vec3 c = mix(vec3(.025, .02, .012), vec3(.09, .07, .035), hh); return mix(c, vec3(.05, .07, .02), smoothstep(.5, .8, n) * .5); }
  if (L == 6) return mix(vec3(.08, .075, .07), vec3(.3, .29, .27), hh) * mix(vec3(1.), vec3(1.05, 1., .85), smoothstep(.6, .8, m));
  if (L == 7) return mix(vec3(.62, .66, .74), vec3(.9, .92, .95), hh);
  if (L == 9) { float t = h21(floor(worley2P(p * 9., 9.).x * 0. + p * 9.)); return mix(vec3(.006, .012, .004), mix(vec3(.035, .06, .018), vec3(.06, .075, .025), t), hh); }
  return mix(vec3(.2, .17, .12), vec3(.42, .37, .28), hh) * (.85 + .3 * m);
}
vec4 bake(vec2 uv) {
  int L = int(uLayer + .5);
  if (uMode < .5) return vec4(aL(uv, L), 1.);
  float e = 1. / 512., s = (L == 6 ? 5. : L == 7 ? 1.4 : 3.);
  float dx = hL(uv + vec2(e, 0.), L) - hL(uv - vec2(e, 0.), L), dy = hL(uv + vec2(0., e), L) - hL(uv - vec2(0., e), L);
  vec3 n = normalize(vec3(-dx * s, -dy * s, 1.));
  float rough = L == 7 ? .55 : L == 6 ? .82 : .93;
  return vec4(n * .5 + .5, rough);
}`,RT=[[.09,.14,.032],[.13,.15,.045],[.36,.27,.1],[.07,.1,.03],[.11,.075,.045],[.055,.045,.025],[.19,.18,.17],[.78,.81,.86],[.31,.27,.2],[.03,.05,.015]],q0=null;function CT(){let i=U0(1024,10,r1,{srgb:!0,uniforms:{uMode:{value:0}}}),t=U0(512,10,r1,{uniforms:{uMode:{value:1}}}),e=Yi(512,"vec4 bake(vec2 uv){ return vec4(fbmP(uv*6., 6., 6), fbmP(uv*23.+7., 23., 4), fbmP(uv*3.+2., 3., 3), 1.); }",{readback:!0});tu.px=e.userData.pixels,tu.n=e.userData.size;let n=new En(xe.colorCanvas);n.colorSpace=Pe,n.flipY=!1,n.anisotropy=zn,n.generateMipmaps=!0;let r=new En(xe.classCanvas);r.colorSpace=dn,r.flipY=!1,r.magFilter=Ke,r.minFilter=Ke,r.generateMipmaps=!1;let s={uLand:{value:n},uClass:{value:r},uDetD:{value:i},uDetN:{value:t},uMacro:{value:e},uLandRect:{value:new ye(xe.x0,xe.z0,xe.size,xe.px)},uMeans:{value:RT.map(a=>new L(...a))}},o=new Ue({color:16777215,roughness:.92,metalness:0});return o.name="ground",o.userData.U=s,Be(o,a=>{Object.assign(a.uniforms,s),a.vertexShader=a.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vGP; varying vec3 vGN;`).replace("#include <project_vertex>",`#include <project_vertex>
vGP = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = normal;`),a.fragmentShader=a.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vGP; varying vec3 vGN;
uniform sampler2D uLand, uClass, uMacro; uniform mediump sampler2DArray uDetD, uDetN;
uniform vec4 uLandRect; uniform vec3 uMeans[10];
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }`).replace("#include <map_fragment>",`
vec3 gN = normalize(vGN); vec2 wp = vGP.xz;
float camD = length(vGP - cameraPosition);
vec2 luv = (wp - uLandRect.xy) / uLandRect.z;
float inside = step(0., luv.x) * step(luv.x, 1.) * step(0., luv.y) * step(luv.y, 1.);
float edge = inside * smoothstep(0., .035, min(min(luv.x, 1. - luv.x), min(luv.y, 1. - luv.y)));
vec3 landCol = texture2D(uLand, luv).rgb;
vec4 cl = texture2D(uClass, luv);
int surf = int(cl.b * 255. / 28. + .5); float ang = cl.g * PI; float forest = cl.r;
// detail layer for this surface
int L = forest > .5 ? 9 : surf == 1 ? 2 : surf == 2 ? 3 : surf == 3 ? 4 : surf == 4 ? 2 : surf == 6 ? 8 : surf == 8 ? 0 : surf == 5 ? 8 : 1;
bool rows = (L == 2 || L == 3 || L == 4);
vec2 dA = rows ? rot2(wp, -ang) / 7. : L == 9 ? wp / 26. : wp / 7.;
vec2 dB = rot2(wp, 0.61) / 31.;
vec4 ta = texture(uDetD, vec3(dA, float(L))), tb = texture(uDetD, vec3(dB, float(L)));
vec3 det = (rows || L == 9) ? ta.rgb : mix(ta.rgb, tb.rgb, .38);
vec3 dmod = det / uMeans[L];
vec3 mac = texture2D(uMacro, wp / 2400.).rgb;
float fade = 1. - smoothstep(L == 9 ? 4000. : 1500., L == 9 ? 14000. : 6000., camD);
vec3 valley = landCol * mix(vec3(1.), dmod, fade * .85) * (.9 + .2 * mac.r);
if (!rows && L != 9) valley *= .86 + .28 * texture2D(uMacro, wp / 330.).g;          // patchiness within meadows
if (surf == 8) { float sw = max(fwidth(wp.y) * .5, .01), st = (floor((wp.y + sw) / 24.) * 12. + min(mod(wp.y + sw, 24.), 12.) - floor((wp.y - sw) / 24.) * 12. - min(mod(wp.y - sw, 24.), 12.)) / (2. * sw);
  valley *= .95 + .07 * st; }                                                       // mowing stripes along the runway
// mountains: grass / rock / snow by altitude and slope
float hgt = vGP.y, slope = 1. - gN.y;
float snowLine = 2250. + (mac.g - .5) * 700.;
float rockF = max(smoothstep(.2, .38, slope + (mac.b - .5) * .2) * smoothstep(60., 260., hgt), smoothstep(1700., 2300., hgt + (mac.g - .5) * 500.) * .85);
float snowF = smoothstep(snowLine - 120., snowLine + 120., hgt) * (1. - smoothstep(.38, .6, slope));
vec3 grassM = texture(uDetD, vec3(wp / 9., 0.)).rgb * (.8 + .4 * mac.r);
vec3 rockM = mix(texture(uDetD, vec3(wp / 23., 6.)).rgb, texture(uDetD, vec3(rot2(wp, 1.1) / 97., 6.)).rgb, .45);
vec3 snowM = texture(uDetD, vec3(wp / 17., 7.)).rgb;
// conifer forest on the lower mountain slopes, alpine meadow above, rock on steep ground, snow on top
float forestM = smoothstep(.45, .6, mac.r + mac.g * .3) * (1. - smoothstep(1300., 1650., hgt + (mac.b - .5) * 300.)) * smoothstep(90., 220., hgt) * (1. - smoothstep(.5, .7, slope));
vec3 conifer = texture(uDetD, vec3(wp / 19., 5.)).rgb * vec3(.55, 1.05, .6) * 1.25;
vec3 alpine = mix(grassM, grassM * vec3(1.25, 1.05, .7), smoothstep(900., 1600., hgt));
vec3 mount = mix(mix(mix(alpine, conifer, forestM), rockM, rockF), snowM, snowF);
float mountF = max(1. - edge, smoothstep(140., 420., hgt));
diffuseColor.rgb = mix(valley, mount, mountF);
int NL = mountF > .5 ? (snowF > .5 ? 7 : rockF > .5 ? 6 : 0) : L;
vec2 nUV = mountF > .5 ? wp / (NL == 6 ? 23. : NL == 7 ? 17. : 9.) : dA;
vec4 dn = texture(uDetN, vec3(nUV, float(NL)));
float gRough = dn.a;`).replace("#include <roughnessmap_fragment>","float roughnessFactor = gRough;").replace("#include <normal_fragment_maps>",`{
  vec3 T = normalize(vec3(1., 0., 0.) - gN * gN.x), B = normalize(cross(T, gN));
  vec3 tn = dn.xyz * 2. - 1.; if (rows && mountF < .5) tn.xy = rot2(tn.xy, ang);
  tn.xy *= 1.1 * fade;
  vec3 wn = normalize(T * tn.x + B * tn.y + gN * tn.z);
  normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
}`)},"ground"),o}var tu={px:null,n:512};function IT(i,t,e){let n=tu.n,r=i/2400*n-.5,s=t/2400*n-.5,o=Math.floor(r),a=Math.floor(s),l=r-o,c=s-a;for(let h=0;h<3;h++){let u=(f,d)=>tu.px[((d%n+n)%n*n+(f%n+n)%n)*4+h]/255;e[h]=(u(o,a)*(1-l)+u(o+1,a)*l)*(1-c)+(u(o,a+1)*(1-l)+u(o+1,a+1)*l)*c}return e}var fl=(i,t,e)=>{let n=Math.min(1,Math.max(0,(e-i)/(t-i)));return n*n*(3-2*n)},LT=[0,0,0],s1=new L;function l1(i,t){if(!tu.px)return 0;let e=Ie(i,t);if(e<250)return 0;let n=[(i-xe.x0)/xe.size,(t-xe.z0)/xe.size],r=n[0]<0||n[0]>1||n[1]<0||n[1]>1?0:fl(0,.035,Math.min(n[0],1-n[0],n[1],1-n[1]));if(Math.max(1-r,fl(140,420,e))<.5)return 0;a1(i,t,s1);let s=1-s1.y,o=IT(i,t,LT);return fl(.45,.6,o[0]+o[1]*.3)*(1-fl(1300,1650,e+(o[2]-.5)*300))*fl(90,220,e)*(1-fl(.5,.7,s))}var Y0=24,mr=pn.size/Y0,PT=[128,64,32,16,8],DT=[3200,8500,18e3,34e3,1/0],c1=[];function h1(i,t,e){let n=PT[e],r=n+1,s=mr/n,o=pn.x0+(i+.5)*mr,a=pn.z0+(t+.5)*mr,l=4*r,c=r*r+l,h=new Float32Array(c*3),u=new Float32Array(c*3),f=[],d=new L,p=(M,_,x,b)=>{let S=Ie(_,x);a1(_,x,d),h[M*3]=_-o,h[M*3+1]=S-b,h[M*3+2]=x-a,u[M*3]=d.x,u[M*3+1]=d.y,u[M*3+2]=d.z};for(let M=0;M<r;M++)for(let _=0;_<r;_++)p(M*r+_,o-mr/2+_*s,a-mr/2+M*s,0);for(let M=0;M<n;M++)for(let _=0;_<n;_++){let x=M*r+_,b=x+1,S=x+r,y=S+1;f.push(x,S,b,b,S,y)}let v=s*.6+20,g=r*r,m=[[0,0,1,0],[r-1,0,0,1],[r-1,r-1,-1,0],[0,r-1,0,-1]];for(let[M,_,x,b]of m){let S=g;for(let y=0;y<r;y++){let T=M+x*y,A=_+b*y;p(g++,o-mr/2+T*s,a-mr/2+A*s,v)}for(let y=0;y<r-1;y++){let T=M+x*y,A=_+b*y,P=A*r+T,N=(_+b*(y+1))*r+(M+x*(y+1)),U=S+y,D=S+y+1;f.push(P,N,U,N,D,U)}}let w=new Pt;return w.setAttribute("position",new le(h,3)),w.setAttribute("normal",new le(u,3)),w.setIndex(f),w.computeBoundingSphere(),w.computeBoundingBox(),w}function u1(){q0=CT();for(let i=0;i<Y0;i++)for(let t=0;t<Y0;t++){let e={tx:t,tz:i,cx:pn.x0+(t+.5)*mr,cz:pn.z0+(i+.5)*mr,geos:[],mesh:null,lod:-1};e.mesh=new It(h1(t,i,4),q0),e.geos[4]=e.mesh.geometry,e.lod=4,e.mesh.position.set(e.cx,0,e.cz),e.mesh.receiveShadow=!0,e.mesh.castShadow=!1,e.mesh.matrixAutoUpdate=!1,e.mesh.updateMatrix(),e.mesh.name="terrain",ge.add(e.mesh),c1.push(e)}return q0}function Yd(i,t=2){let e=0;for(let n of c1){let r=Math.max(0,Math.abs(i.x-n.cx)-mr/2),s=Math.max(0,Math.abs(i.z-n.cz)-mr/2),o=Math.hypot(r,s,Math.max(0,i.y-2e3)*.5),a=DT.findIndex(l=>o<l);if(!n.geos[a])if(e<t||t<0)n.geos[a]=h1(n.tx,n.tz,a),e++;else{let l=a+1;for(;l<5&&!n.geos[l];)l++;a=l}a!==n.lod&&(n.mesh.geometry=n.geos[a],n.lod=a);for(let l=0;l<3;l++)n.geos[l]&&l<a-1&&(n.geos[l].dispose(),n.geos[l]=null)}return e}var Ro=[];function NT(i,t=30){let e=new oo(i.map(([r,s])=>new L(r,0,s)),!1,"centripetal"),n=Math.max(4,Math.round(e.getLength()/t));return e.getSpacedPoints(n).map(r=>[r.x,r.z])}function Cs(i,t,e,n=0,r=!0){let s={pts:r?NT(i):i,width:t,kind:e,traffic:n};return Ro.push(s),s}function f1(i){let t=je.cx,e=je.cz,n=je.r+250;Cs([[-27e3,-1200],[-17e3,-2200],[-9e3,-2700],[-3200,-2650],[-150,-2600],[4200,-3e3],[t-n,e]],24,"hw",70),Cs([[-4200,-29e3],[-3600,-16e3],[-3200,-2650],[-2700,7e3],[-800,16e3],[-1500,28e3]],24,"hw",60),Cs([[-150,-960],[-150,-1500],[-120,-2100],[-150,-2600]],16,"road",14);let r=[];for(let a=0;a<=72;a++){let l=a/72*Ni;r.push([t+Math.cos(l)*n,e+Math.sin(l)*n])}Cs(r,24,"hw",110);for(let a of[-1.1,.35,1.25,2.15,-2.2]){let l=[];for(let c=0;c<=5;c++){let h=n+c*3600;l.push([t+Math.cos(a)*h+Math.sin(c*1.7)*350,e+Math.sin(a)*h+Math.cos(c*1.3)*350])}Cs(l,24,"hw",55)}for(let a of i){a.len=a.r*1.7,a.side=a.r*.9;let l=Math.cos(a.ang),c=Math.sin(a.ang);Cs([[a.x-l*a.len/2,a.z-c*a.len/2],[a.x+l*a.len/2,a.z+c*a.len/2]],7,"road",2),Cs([[a.x+c*a.side,a.z-l*a.side],[a.x-c*a.side,a.z+l*a.side]],6,"road",1)}let s=new di(99),o=Ro.filter(a=>a.kind==="hw");for(let a of i){let l=null,c=1e12;for(let f of o)for(let d=0;d<f.pts.length;d+=4){let[p,v]=f.pts[d],g=Math.hypot(p-a.x,v-a.z);g<c&&(c=g,l=[p,v])}if(!l)continue;let h=[[a.x,a.z]],u=Math.max(2,Math.round(c/1800));for(let f=1;f<u;f++){let d=f/u;h.push([a.x+(l[0]-a.x)*d+s.range(-300,300),a.z+(l[1]-a.z)*d+s.range(-300,300)])}h.push(l),Cs(h,7,"road",3),a.road=h}return Ro}function FT(i){return ll(256,1024,(t,e,n)=>{t.fillStyle="#34373b",t.fillRect(0,0,e,n);for(let s=0;s<9e3;s++){let o=Math.random()*60|0;t.fillStyle=`rgba(${o},${o},${o},0.12)`,t.fillRect(Math.random()*e,Math.random()*n,2,2)}let r=(s,o,a)=>{if(t.fillStyle="rgba(232,232,224,0.9)",!a)t.fillRect(s-o/2,0,o,n);else for(let l=0;l<n;l+=a[0]+a[1])t.fillRect(s-o/2,l,o,a[0])};if(i==="hw"){let s=e/24;t.fillStyle="#8c8c86",t.fillRect(e/2-1.5*s,0,3*s,n);for(let o of[-1,1])r(e/2+o*1.9*s,3,null),r(e/2+o*10.8*s,3,null),r(e/2+o*6.35*s,3,[3/30*n,9/30*n]);t.fillStyle="rgba(0,0,0,0.18)";for(let o of[-1,1])for(let a of[4.1,8.6])t.fillRect(e/2+o*a*s-6,0,12,n)}else r(e*.06,3,null),r(e*.94,3,null),r(e/2,3,[3/30*n,6/30*n])},{srgb:!0})}function UT(i,t,e=.3,n=30){let r=i.pts,s=[],o=[],a=[],l=[],c=0;for(let f=0;f<r.length;f++){let d=r[Math.max(0,f-1)],p=r[Math.min(r.length-1,f+1)],v=p[0]-d[0],g=p[1]-d[1],m=Math.hypot(v,g)||1,w=g/m,M=-v/m;f>0&&(c+=Math.hypot(r[f][0]-r[f-1][0],r[f][1]-r[f-1][1]));for(let _ of[1,-1]){let x=r[f][0]+w*i.width/2*_,b=r[f][1]+M*i.width/2*_;s.push(x,Math.max(Ie(x,b),Ie(r[f][0],r[f][1]))+e,b),l.push(0,1,0),o.push(_>0?0:1,c/n)}if(f>0){let _=f*2;a.push(_-2,_-1,_,_-1,_+1,_)}}let h=new Pt;h.setAttribute("position",new ct(s,3)),h.setAttribute("normal",new ct(l,3)),h.setAttribute("uv",new ct(o,2)),h.setIndex(a);let u=new It(h,t);return u.receiveShadow=!0,u.name="road-"+i.kind,ge.add(u),i.length=c,u}function d1(){let i={};for(let t of["hw","road"]){let e=FT(t);e.anisotropy=zn,i[t]=Be(new Ue({map:e,roughness:.88,metalness:0}),null,"road")}for(let t of Ro)t.kind!=="street"&&UT(t,i[t.kind==="hw"?"hw":"road"],t.kind==="hw"?.35:.3)}var $d=10;function p1(i=[]){let e=Ro.filter(b=>b.traffic>0).concat(i).map(b=>{let S=[],y=0,T=0,A=b.pts,P=[];for(let U=0;U<A.length-1;U++)P.push(Math.hypot(A[U+1][0]-A[U][0],A[U+1][1]-A[U][1]));let N=P.reduce((U,D)=>U+D,0);for(let U=0;U<=N;U+=$d){for(;T<P.length-1&&y+P[T]<U;)y+=P[T],T++;let D=P[T]?(U-y)/P[T]:0,O=A[T][0]+(A[T+1][0]-A[T][0])*D,q=A[T][1]+(A[T+1][1]-A[T][1])*D;S.push([O,b.y!==void 0?b.y:Ie(O,q)+(b.kind==="hw"?.35:.3),q])}return{r:b,pts:S,len:(S.length-1)*$d}}),n=Math.max(...e.map(b=>b.pts.length)),r=e.length,s=new Float32Array(n*r*4);e.forEach((b,S)=>b.pts.forEach((y,T)=>{let A=(S*n+T)*4;s[A]=y[0],s[A+1]=y[1],s[A+2]=y[2],s[A+3]=1}));let o=new Un(s,n,r,Mn,yn);o.needsUpdate=!0;let a=[[new Xe(1.8,.7,4.4).translate(0,.6,0),[1,1,1],0],[new Xe(1.62,.5,2.3).translate(0,1.18,.25),[.12,.14,.16],0],[new Xe(1.5,.16,.05).translate(0,.75,-2.22),[1,1,.9],1],[new Xe(1.5,.14,.05).translate(0,.78,2.22),[.8,.05,.04],2]],l=[],c=[],h=[],u=[];for(let[b,S,y]of a){let T=b.toNonIndexed();for(let A=0;A<T.attributes.position.count;A++)l.push(T.attributes.position.getX(A),T.attributes.position.getY(A),T.attributes.position.getZ(A)),c.push(T.attributes.normal.getX(A),T.attributes.normal.getY(A),T.attributes.normal.getZ(A)),h.push(...S),u.push(y)}let f=new Pt;f.setAttribute("position",new ct(l,3)),f.setAttribute("normal",new ct(c,3)),f.setAttribute("color",new ct(h,3)),f.setAttribute("aLamp",new ct(u,1));let d=[],p=new di(2024),v=[15264492,12172737,1842979,9051416,2375283,12890746,15921908,5002588,3099962].map(b=>new ot(b));e.forEach((b,S)=>{let y=b.r,T=Math.round(b.len/1e3*y.traffic);for(let A=0;A<T;A++){let P=p.chance(.5)?1:-1,N=y.kind==="hw"?[3.9,7.8]:y.kind==="street"?[3.2]:[1.9];d.push({row:S,s0:p.range(0,b.len),v:(y.kind==="hw"?p.range(24,36):y.kind==="street"?p.range(8,14):p.range(14,22))*P,lane:p.pick(N),len:b.len,col:p.pick(v)})}});let g=Be(new Ue({vertexColors:!0,roughness:.35,metalness:.5}),b=>{Object.assign(b.uniforms,{uPaths:{value:o},uTime:Re.time,uNight:Re.night}),b.vertexShader=b.vertexShader.replace("#include <common>",`#include <common>
uniform sampler2D uPaths; uniform float uTime; attribute vec4 aCar; attribute float aLen; attribute float aLamp; varying float vLamp;
vec3 pathAt(float row, float s){ float f = s / ${$d.toFixed(1)}; int i = int(floor(f)); vec3 a = texelFetch(uPaths, ivec2(i, int(row)), 0).xyz, b = texelFetch(uPaths, ivec2(i + 1, int(row)), 0).xyz; return mix(a, b, fract(f)); }`).replace("#include <beginnormal_vertex>",`
float cs = mod(aCar.y + uTime * aCar.z, aLen - ${$d.toFixed(1)});
vec3 cp = pathAt(aCar.x, cs), cq = pathAt(aCar.x, cs + 4.);
vec3 cf = normalize(cq - cp) * sign(aCar.z); vec3 cr = normalize(vec3(-cf.z, 0., cf.x)), cu = vec3(0., 1., 0.);
vec3 objectNormal = cr * normal.x + cu * normal.y - cf * normal.z;`).replace("#include <begin_vertex>","vec3 transformed = cp + cr * (position.x + aCar.w) + cu * position.y - cf * position.z; vLamp = aLamp;"),b.fragmentShader=b.fragmentShader.replace("#include <common>",`#include <common>
uniform float uNight; varying float vLamp;`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
totalEmissiveRadiance += (vLamp > .5 && vLamp < 1.5 ? vec3(1., .95, .8) * 3. : vLamp > 1.5 ? vec3(1., .08, .05) * 1.6 : vec3(0.)) * (0.05 + uNight);`)},"traffic"),m=new ar(f,g,d.length),w=new Float32Array(d.length*4),M=new Float32Array(d.length),_=new Gt,x=new ot;return d.forEach((b,S)=>{w.set([b.row+.5,b.s0,b.v,b.lane*Math.sign(b.v)*Math.sign(b.v)],S*4),M[S]=b.len,m.setMatrixAt(S,_),m.setColorAt(S,b.col)}),f.setAttribute("aCar",new ci(w,4)),f.setAttribute("aLen",new ci(M,1)),m.frustumCulled=!1,m.castShadow=!1,m.receiveShadow=!0,m.name="traffic",ge.add(m),{mesh:m,count:d.length}}var De={},Is=[],mi=512,Hn=1024;function ke(i,t,e){t.name=i,t.i=Is.length,t.tileH=t.tileH||t.storey*4,t.storey=t.storey||t.tileH,t.draw=e,Is.push(t),De[i]=t}{let i=(M="#5f7a94",_="#1e2b37")=>[M,_],t=(M,_,x)=>{M.fill(_,0,.72),M.noise(9e3,.07,2);for(let b=0;b<M.tileH;b+=.075)M.rm(0,b,M.tileW,b+.013,x,0,.64)},e=(M,_)=>{M.fill(_,0,.7),M.noise(2500,.03,3);for(let x=0;x<M.tileH;x+=.18)M.rm(0,x,M.tileW,x+.03,"rgba(0,0,0,.13)",0,.6),M.rm(0,x+.03,M.tileW,x+.06,"rgba(255,255,255,.14)",0,.76)},n=(M,_)=>{M.fill(_,0,.7);for(let x=0;x<M.tileW;x+=.25)M.rm(x,0,x+.08,M.tileH,"rgba(0,0,0,.12)",0,.55),M.rm(x+.08,0,x+.13,M.tileH,"rgba(255,255,255,.13)",0,.82);M.noise(2500,.04,3)},r=["#1f2d4a","#2b4a34","#6e1f24","#1b1b1d","#3c5a6b","#5a3a5e","#7a5a2a"],s=(M,_,x,b,S,y,T,A=!0)=>{M.rm(_,x,_+b,x+S,y,0,.6),M.rm(_+.07,x+.07,_+b-.07,x+S-.07,T,1,.36),A&&(M.rm(_+b/2-.03,x+.07,_+b/2+.03,x+S-.07,y,0,.6),M.rm(_+.07,x+S*.52,_+b-.07,x+S*.52+.06,y,0,.6))},o=(M,_,x,b,S,y=1.5)=>T=>{T.fill(M,0,.8);let A=Math.round(12/y);for(let P=0;P<4;P++){let N=P*4;for(let U=0;U<A;U++){let D=U*y+.05,O=(U+1)*y-.05;T.rm(D,N+.05,O,N+1.05,[b,S],0,.6),T.rm(D,N+1.12,O,N+3.95,[_,x],1,.5)}}T.noise(900,.035,2)};ke("cw_blue",{tileW:12,storey:4,lit:[8,4],rough:.3,metal:.45,litFrac:.34,warm:.25,wall:"#8e979f"},o("#8d969e","#6e8fae","#23374d","#3b4d5e","#2a3947")),ke("cw_dark",{tileW:12,storey:4,lit:[8,4],rough:.28,metal:.4,litFrac:.3,warm:.3,wall:"#34373b"},o("#2f3236","#5a5c5c","#15171a","#2c2d2f","#1c1d20")),ke("cw_green",{tileW:12,storey:4,lit:[8,4],rough:.3,metal:.45,litFrac:.34,warm:.25,wall:"#a7b0b3"},o("#aab3b6","#86a8ab","#2b4a52","#5a7577","#3c5658")),ke("cw_bronze",{tileW:12,storey:4,lit:[4,4],rough:.3,metal:.5,litFrac:.32,warm:.4,wall:"#5a4a3a"},o("#4d3f31","#8a7a62","#2e261d","#3d3228","#261f18",3)),ke("office_ribbon",{tileW:12,storey:3.9,lit:[8,4],rough:.8,metal:0,litFrac:.3,warm:.3,wall:"#c9c5bc"},M=>{M.fill("#cbc7be",0,.72),M.noise(5e3,.06,3);for(let _=0;_<4;_++){let x=_*3.9;M.rm(0,x+1,12,x+3.05,"#3a4046",0,.45);for(let b=0;b<8;b++)M.rm(b*1.5+.06,x+1.06,(b+1)*1.5-.06,x+3,i("#627e98","#1f2d3b"),1,.38);M.rm(0,x+3.05,12,x+3.13,"#e2ded6",0,.9)}}),ke("office_stone",{tileW:12,storey:3.9,lit:[4,4],rough:.78,metal:0,litFrac:.3,warm:.45,wall:"#d4ccb8"},M=>{M.fill("#d6cfbd",0,.74),M.noise(6e3,.05,3);for(let _=0;_<15.6;_+=.6)M.rm(0,_,12,_+.025,"rgba(0,0,0,.10)",0,.66);for(let _=0;_<4;_++)for(let x=0;x<4;x++){let b=_*3.9,S=x*3+.65;M.rm(S-.08,b+.82,S+1.78,b+3.28,"#8f8878",0,.55),M.rm(S,b+.9,S+1.7,b+3.2,i("#5d7893","#1c2a38"),1,.4),M.rm(S+.83,b+.9,S+.87,b+3.2,"#2b2e31",0,.5),M.rm(S-.15,b+.78,S+1.85,b+.86,"#e6e0d2",0,.9)}}),ke("office_grid",{tileW:12,storey:3.9,lit:[6,4],rough:.82,metal:0,litFrac:.28,warm:.35,wall:"#bdbab1"},M=>{M.fill("#bebab0",0,.8),M.noise(5e3,.06,3);for(let _=0;_<4;_++)for(let x=0;x<6;x++){let b=_*3.9,S=x*2;M.rm(S+.28,b+1,S+1.72,b+3.35,"#6f6c66",0,.5),M.rm(S+.34,b+1.04,S+1.66,b+3.3,i("#56708a","#18242f"),1,.3)}}),ke("res_brick",{tileW:13.6,storey:3.1,lit:[4,4],rough:.88,metal:0,litFrac:.42,warm:.8,wall:"#8a4c3a"},M=>{t(M,"#8c4b39","rgba(225,215,200,.35)");for(let _=0;_<4;_++)for(let x=0;x<4;x++){let b=_*3.1,S=x*3.4+1.05;M.rm(S-.12,b+2.62,S+1.42,b+2.8,"#d9d2c3",0,.88),M.rm(S-.1,b+.78,S+1.4,b+.86,"#d9d2c3",0,.9),s(M,S,b+.86,1.3,1.74,"#f0ede6",i())}}),ke("res_render",{tileW:13.6,storey:3.1,lit:[4,4],rough:.86,metal:0,litFrac:.45,warm:.85,wall:"#e4ddcf"},M=>{M.fill("#e6dfd1",0,.74),M.noise(7e3,.04,4);for(let _=0;_<4;_++){let x=_*3.1;M.rm(0,x+3,13.6,x+3.1,"#d2cabb",0,.85);for(let b=0;b<4;b++){let S=b*3.4+1.1,y=["#3f5a52","#4a5663","#6b4a3a","#556b4a"][M.r()*4|0];M.rm(S-.62,x+.9,S-.02,x+2.45,y,0,.8),M.rm(S+1.22,x+.9,S+1.82,x+2.45,y,0,.8),s(M,S,x+.9,1.2,1.55,"#ece8e0",i()),M.rm(S-.1,x+.84,S+1.3,x+.9,"#cfc7b8",0,.9)}}}),ke("res_modern",{tileW:13.6,storey:3.1,lit:[4,4],rough:.7,metal:0,litFrac:.48,warm:.75,wall:"#dcdcd8"},M=>{M.fill("#dededa",0,.76),M.noise(4e3,.035,3);for(let _=0;_<4;_++){let x=_*3.1;for(let b=0;b<4;b++){let S=b*3.4+.35;M.rm(S,x+.12,S+2.7,x+2.75,"#3b3f44",0,.5),M.rm(S+.05,x+.17,S+2.65,x+2.7,i("#6b8599","#223140"),1,.36),M.rm(S+1.32,x+.17,S+1.38,x+2.7,"#3b3f44",0,.5),b%2===0&&(M.rm(S-.2,x,S+6.3,x+.22,"#f2f2ef",0,.95),M.rm(S-.2,x+.22,S+6.3,x+1.15,"rgba(170,195,205,.55)",0,.9))}}}),ke("res_yellow",{tileW:13.6,storey:3.1,lit:[4,4],rough:.88,metal:0,litFrac:.42,warm:.85,wall:"#b89a68"},M=>{t(M,"#b99a66","rgba(235,228,210,.35)");for(let _=0;_<4;_++)for(let x=0;x<4;x++){let b=_*3.1,S=x*3.4+1.12;M.rm(S-.1,b+2.72,S+1.26,b+2.84,"#e9e2d0",0,.88),s(M,S,b+.8,1.16,1.9,"#f3f0ea",i()),M.rm(S-.08,b+.72,S+1.24,b+.8,"#2a2a2a",0,.9)}});let a=M=>_=>{M(_);for(let x of[0,6.4])_.rm(x,0,x+.07,12,"#3a3a3a",0,.8);for(let x=0;x<4;x++)for(let b=0;b<4;b++){let S=x*3,y=b*3.2+1.05;_.rm(y-.1,S+.78,y+1.2,S+.85,"#dcd5c6",0,.9),s(_,y,S+.85,1.1,1.65,"#f1eee7",i()),_.rm(y-.1,S+2.5,y+1.2,S+2.64,"#dcd5c6",0,.88)}},l=M=>t(M,"#8e4d3a","rgba(225,215,200,.32)"),c=M=>{M.fill("#e9e3d6",0,.74),M.noise(6e3,.04,4)};ke("row_brick",{tileW:12.8,storey:3,lit:[4,4],rough:.88,metal:0,litFrac:.45,warm:.85,wall:"#8d4f3b"},a(l)),ke("row_paint",{tileW:12.8,storey:3,lit:[4,4],rough:.86,metal:0,litFrac:.45,warm:.85,wall:"#e6e0d3"},a(c)),ke("house_siding",{tileW:12,storey:2.8,lit:[4,4],rough:.8,metal:0,litFrac:.4,warm:.9,wall:"#e6e2da"},M=>{e(M,"#e8e4dc");for(let _=0;_<4;_++)for(let x=0;x<4;x++){if(x===2)continue;let b=_*2.8,S=x*3+.95;M.rm(S-.1,b+.82,S+1.2,b+2.3,"#f7f6f2",0,.8),s(M,S,b+.92,1.1,1.28,"#f7f6f2",i("#617b92","#1f2b36"))}}),ke("gf_shop",{tileW:12,tileH:4.5,lit:[2,1],rough:.6,metal:.1,litFrac:.85,warm:.8,wall:"#bdb6a8"},M=>{M.fill("#bab3a5",0,.8),M.noise(3e3,.05,3);for(let _=0;_<2;_++){let x=_*6,b=["#1d3a5a","#7b1e22","#23513a","#e9e4d8","#2d2d30","#a4611c"][M.r()*6|0];M.rm(x+.25,3.55,x+5.75,4.3,b,0,.86),M.rm(x+1.2,3.8,x+4.8,4.05,"rgba(255,255,255,.55)",0,.86),M.rm(x+.25,.45,x+5.75,3.45,"#2b2f33",0,.5),M.rm(x+.33,.5,x+4.1,3.38,i("#8aa2b2","#26343f"),1,.4),M.rm(x+4.25,.03,x+5.65,3.38,i("#4c5a66","#161c22"),1,.36),M.rm(x+.25,0,x+4.15,.45,"#3a3836",0,.7)}}),ke("gf_lobby",{tileW:12,tileH:6,lit:[4,1],rough:.5,metal:.2,litFrac:.9,warm:.6,wall:"#3c3f43"},M=>{M.fill("#3a3d41",0,.8);for(let _=0;_<8;_++)M.rm(_*1.5+.06,.1,(_+1)*1.5-.06,5.2,i("#8eaab8","#243440"),1,.4);M.rm(0,5.2,12,6,"#2c2f33",0,.85);for(let _ of[0,6])M.rm(_,0,_+.45,6,"#5b5750",0,.9);M.rm(4.6,0,7.4,2.6,"#1b2229",1,.3)}),ke("gf_res",{tileW:13.6,tileH:3.6,lit:[4,1],rough:.85,metal:0,litFrac:.4,warm:.85,wall:"#c9c2b4"},M=>{M.fill("#c8c1b3",0,.76),M.noise(4e3,.05,3);for(let _=.45;_<3.6;_+=.45)M.rm(0,_,13.6,_+.04,"rgba(0,0,0,.18)",0,.6);for(let _=0;_<4;_++){let x=_*3.4+1;_===1?(M.rm(x-.1,0,x+1.6,2.75,"#4a3a2e",0,.45),M.rm(x+.05,.05,x+1.45,2.2,"#5b3f2c",0,.5),M.rm(x+.15,2.22,x+1.35,2.62,i("#8aa2b2","#2a3842"),1,.4)):s(M,x,1,1.3,1.7,"#efebe3",i())}});let h=M=>_=>{M(_);for(let x=0;x<2;x++){let b=x*6.4,S=r[_.r()*r.length|0];_.rm(b+.55,.3,b+1.65,2.75,"#efeae0",0,.62),_.rm(b+.65,.35,b+1.55,2.25,S,0,.5),_.rm(b+.65,2.3,b+1.55,2.65,i("#8ca3b3","#2b3943"),1,.4),_.rm(b+.4,0,b+1.8,.3,"#d7d1c4",0,.9),_.rm(b+2.9,.75,b+5.2,2.55,"#f1eee7",0,.62),_.rm(b+2.98,.83,b+5.12,2.47,i(),1,.38),_.rm(b+3.68,.83,b+3.74,2.47,"#f1eee7",0,.62),_.rm(b+4.38,.83,b+4.44,2.47,"#f1eee7",0,.62),_.rm(b,0,b+.07,3,"#3a3a3a",0,.8)}};ke("gf_row_brick",{tileW:12.8,tileH:3,lit:[2,1],rough:.88,metal:0,litFrac:.55,warm:.9,wall:"#8d4f3b"},h(l)),ke("gf_row_paint",{tileW:12.8,tileH:3,lit:[2,1],rough:.86,metal:0,litFrac:.55,warm:.9,wall:"#e6e0d3"},h(c)),ke("gf_house",{tileW:12,tileH:3.1,lit:[4,1],rough:.8,metal:0,litFrac:.5,warm:.9,wall:"#e6e2da"},M=>{e(M,"#e8e4dc"),M.rm(0,0,12,.32,"#9c968c",0,.85);for(let _=0;_<4;_++){let x=_*3;if(_===1){let b=r[M.r()*r.length|0];M.rm(x+.95,.32,x+2.05,2.55,"#f7f6f2",0,.8),M.rm(x+1.05,.32,x+1.95,2.45,b,0,.55),M.rm(x+1.2,1.85,x+1.8,2.3,i("#8aa2b2","#2a3842"),1,.4),M.rm(x+.6,2.6,x+2.4,2.8,"#f7f6f2",0,.92)}else M.rm(x+.85,.95,x+2.15,2.45,"#f7f6f2",0,.8),s(M,x+.95,1.05,1.1,1.3,"#f7f6f2",i("#617b92","#1f2b36"))}}),ke("gf_house_side",{tileW:12,tileH:3.1,lit:[4,1],rough:.8,metal:0,litFrac:.45,warm:.9,wall:"#e6e2da"},M=>{e(M,"#e8e4dc"),M.rm(0,0,12,.32,"#9c968c",0,.85);for(let _ of[0,2]){let x=_*3;M.rm(x+.85,.95,x+2.15,2.45,"#f7f6f2",0,.8),s(M,x+.95,1.05,1.1,1.3,"#f7f6f2",i("#617b92","#1f2b36"))}}),ke("gf_garage",{tileW:12,tileH:3,lit:[1,1],rough:.8,metal:0,litFrac:0,warm:.9,wall:"#e6e2da"},M=>{e(M,"#e8e4dc"),M.rm(0,0,12,.3,"#9c968c",0,.85),M.rm(2.6,0,9.4,2.45,"#f7f6f2",0,.8),M.rm(2.8,0,9.2,2.3,"#e4e2dc",0,.5);for(let _=.45;_<2.3;_+=.46)M.rm(2.8,_,9.2,_+.05,"rgba(0,0,0,.2)",0,.42)}),ke("gf_dock",{tileW:12,tileH:5,lit:[2,1],rough:.5,metal:.45,litFrac:.3,warm:.3,wall:"#a9b1b8"},M=>{n(M,"#aeb6bd");for(let _=0;_<2;_++){let x=_*6+1.2;M.rm(x-.2,1,x+3.2,4.6,"#555a60",0,.5),M.rm(x,1.2,x+3,4.4,"#8a9096",0,.45);for(let b=1.3;b<4.4;b+=.25)M.rm(x,b,x+3,b+.04,"rgba(0,0,0,.25)",0,.4);M.rm(x+.2,.9,x+.5,1.3,"#111",0,.9),M.rm(x+2.5,.9,x+2.8,1.3,"#111",0,.9),M.rm(x+3.6,0,x+4.5,2.1,"#6d747a",0,.5),M.rm(x+3.2,4.6,x+3.5,4.8,"#fff4c8",1,.8)}}),ke("ind_metal",{tileW:12,storey:6,lit:[4,4],rough:.45,metal:.55,litFrac:.2,warm:.4,wall:"#aab2b9"},M=>{n(M,"#aeb6bd");for(let _=0;_<4;_++){let x=_*6;M.rm(0,x+5.9,12,x+6,"rgba(0,0,0,.2)",0,.6);for(let b of[1,3])M.rm(b*3+.2,x+4.5,b*3+2.8,x+5.3,i("#8fa5b5","#34444f"),1,.45)}}),ke("terminal",{tileW:12,storey:4.5,lit:[8,4],rough:.3,metal:.5,litFrac:.7,warm:.5,wall:"#c5ccd2"},o("#c9d0d6","#9ab7c9","#35505f","#6c8594","#4d6574",1.5)),ke("gf_hangar",{tileW:24,tileH:20,lit:[12,1],rough:.5,metal:.5,litFrac:.6,warm:.3,wall:"#9aa3aa"},M=>{M.fill("#8e979e",0,.55);for(let _=0;_<24;_+=4)M.rm(_,0,_+.1,17.4,"rgba(0,0,0,.4)",0,.4),M.rm(_+.1,0,_+.2,17.4,"rgba(255,255,255,.14)",0,.8);for(let _=.9;_<17.4;_+=.9)M.rm(0,_,24,_+.05,"rgba(0,0,0,.12)",0,.55);M.rm(0,17.4,24,20,"#5d646a",0,.6),M.rm(0,17.4,24,17.6,"#c9a227",0,.8);for(let _=.5;_<24;_+=2)M.rm(_,18.1,_+1.5,19.4,i("#9fb3c2","#3a4a55"),1,.4);M.noise(3e3,.04,3)}),ke("roof_gravel",{tileW:24,tileH:24,lit:[1,1],rough:.95,metal:0,litFrac:0,warm:0,wall:"#6b6b69"},M=>{M.fill("#72726f",0,.6),M.noise(26e3,.09,2);for(let _=0;_<6;_++){let x=M.r()*22,b=M.r()*22;M.rm(x,b,x+.45,b+.45,"#2c2c2c",0,.3)}M.rm(0,11.97,24,12.05,"rgba(0,0,0,.18)",0,.55),M.rm(11.97,0,12.05,24,"rgba(0,0,0,.18)",0,.55)}),ke("roof_light",{tileW:24,tileH:24,lit:[1,1],rough:.85,metal:0,litFrac:0,warm:0,wall:"#c9ccca"},M=>{M.fill("#b4b7b5",0,.6),M.noise(12e3,.05,3);for(let _=0;_<24;_+=2)M.rm(0,_,24,_+.05,"rgba(0,0,0,.09)",0,.75)}),ke("roof_dark",{tileW:24,tileH:24,lit:[1,1],rough:.9,metal:0,litFrac:0,warm:0,wall:"#3f4042"},M=>{M.fill("#434446",0,.6),M.noise(2e4,.08,3);for(let _=0;_<24;_+=1)M.rm(0,_,24,_+.04,"rgba(255,255,255,.05)",0,.72)});let u=M=>{let _=Math.round(pi(M,0,1)*255);return`rgb(${_},${_},${_})`},f=M=>{let _=[0,1,2].map(x=>{let b=document.createElement("canvas");return b.width=x===2?mi/2:mi,b.height=x===2?Hn/2:Hn,b});return _.forEach((x,b)=>{let S=x.getContext("2d");b===2&&S.scale(.5,.5);let y=Gh(1e3+M.i*77),T=mi/M.tileW,A=Hn/M.tileH,P=(U,D,O,q,W)=>{if(b===1)return u(q);if(b===2)return u(W);if(Array.isArray(U)){let tt=S.createLinearGradient(0,Hn-O*A,0,Hn-D*A);return tt.addColorStop(0,U[0]),tt.addColorStop(1,U[1]),tt}return U},N={r:y,tileW:M.tileW,tileH:M.tileH,rm(U,D,O,q,W,tt=0,Z=.7){S.fillStyle=P(W,D,q,tt,Z),S.fillRect(U*T,Hn-q*A,(O-U)*T,(q-D)*A)},fill(U,D=0,O=.7){S.fillStyle=P(U,0,M.tileH,D,O),S.fillRect(0,0,mi,Hn)},noise(U,D,O=3){for(let q=0;q<U;q++){let W=y()*mi,tt=y()*Hn,Z=1+y()*O,at=1+y()*O,lt=y()*90|0;b!==1&&(S.fillStyle=`rgba(${lt},${lt},${lt},${D})`,S.fillRect(W,tt,Z,at))}}};M.draw(N)}),_},d=Is.length,p=new Uint8Array(mi*Hn*4*d),v=new Uint8Array(mi/2*Hn/2*4*d),g=mi/2,m=Hn/2;for(let M of Is){let[_,x,b]=f(M),S=_.getContext("2d").getImageData(0,0,mi,Hn).data,y=x.getContext("2d").getImageData(0,0,mi,Hn).data,T=M.i*mi*Hn*4;for(let D=0;D<Hn;D++){let O=(Hn-1-D)*mi*4,q=T+D*mi*4;for(let W=0;W<mi*4;W+=4)p[q+W]=S[O+W],p[q+W+1]=S[O+W+1],p[q+W+2]=S[O+W+2],p[q+W+3]=y[O+W]}let A=b.getContext("2d").getImageData(0,0,g,m).data,P=M.i*g*m*4,N=2.4,U=(D,O)=>A[((O+m)%m*g+(D+g)%g)*4];for(let D=0;D<m;D++)for(let O=0;O<g;O++){let q=(U(O+1,D)-U(O-1,D))/255*N,W=(U(O,D+1)-U(O,D-1))/255*N,tt=Math.hypot(q,W,1),Z=P+((m-1-D)*g+O)*4;v[Z]=(-q/tt*.5+.5)*255,v[Z+1]=(W/tt*.5+.5)*255,v[Z+2]=(1/tt*.5+.5)*255,v[Z+3]=255}}let w=(M,_,x,b)=>{let S=new Vr(M,_,x,d);return S.format=Mn,S.type=An,S.colorSpace=b?Pe:dn,S.wrapS=S.wrapT=_n,S.minFilter=Nn,S.magFilter=be,S.generateMipmaps=!0,S.anisotropy=zn,S.needsUpdate=!0,S};De._diff=w(p,mi,Hn,!0),De._nrm=w(v,g,m,!1)}var dl={uFacD:{value:De._diff},uFacN:{value:De._nrm},uNight:{value:0},uTile:{value:Is.map(i=>new ye(i.tileW,i.tileH,i.lit[0],i.lit[1]))},uMat:{value:Is.map(i=>new ye(i.rough,i.metal,i.litFrac,i.warm))},uWall:{value:Is.map(i=>{let t=new ot(i.wall);return new L(t.r,t.g,t.b)})}};function v1(i){let t=new Ue({roughness:.8,metalness:0,envMapIntensity:.8});t.name="building-"+i;let e=Is.length;return Be(t,n=>{Object.assign(n.uniforms,dl),n.vertexShader=n.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aFac; attribute vec4 aFac2; attribute vec2 aFac3;
varying vec3 vFP; varying vec4 vFA; varying vec3 vFB; varying vec2 vF3; varying float vFace; varying vec3 vFT; varying vec3 vFBi;`).replace("#include <begin_vertex>",`#include <begin_vertex>
{ vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 lp = position * sc; float top = step(.5, normal.y);
  vec3 tObj = top > .5 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), normal));
  vec3 bObj = top > .5 ? vec3(0., 0., -1.) : vec3(0., 1., 0.);
  ${i==="box"?`float onX = step(.5, abs(normal.x));
  float along = onX > .5 ? (normal.x > 0. ? sc.z * .5 - lp.z : lp.z + sc.z * .5) : (normal.z > 0. ? lp.x + sc.x * .5 : sc.x * .5 - lp.x);
  vFace = top > .5 ? 0. : (onX > .5 ? (normal.x > 0. ? 3. : 4.) : (normal.z > 0. ? 1. : 2.));
  vFB = vec3(aFac2.x, aFac2.y, top > .5 ? -1. : (onX > .5 ? aFac2.w : aFac2.z));`:`float along = uv.x * sc.x;
  vFace = 0.; vFB = vec3(aFac2.x, aFac2.y, top > .5 ? -1. : aFac2.z);`}
  vFP = top > .5 ? vec3(lp.x + sc.x * .5, sc.z * .5 - lp.z, sc.y) : vec3(along, lp.y, sc.y);
  vFA = aFac; vF3 = aFac3;
  mat3 im = mat3(instanceMatrix), mv = mat3(modelViewMatrix);
  vFT = normalize(mv * (im * tObj)); vFBi = normalize(mv * (im * bObj)); }`),n.fragmentShader=n.fragmentShader.replace("#include <common>",`#include <common>
uniform mediump sampler2DArray uFacD; uniform mediump sampler2DArray uFacN;
uniform vec4 uTile[${e}]; uniform vec4 uMat[${e}]; uniform vec3 uWall[${e}]; uniform float uNight;
varying vec3 vFP; varying vec4 vFA; varying vec3 vFB; varying vec2 vF3; varying float vFace; varying vec3 vFT; varying vec3 vFBi;
float fHash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`).replace("#include <map_fragment>",`
float fGlass = 0.; vec3 fEmis = vec3(0.); float fRough = .9, fMetal = 0.; vec3 fNrm = vec3(0., 0., 1.);
{ bool roof = vFB.z < -.5; float gH = vFA.z, par = vFB.x, H = vFP.z;
  bool inG = !roof && vFP.y < gH;
  float gl = abs(vFace - vF3.x) < .5 ? vF3.y : vFA.y;
  float Lf = roof ? vFA.w : (inG ? gl : vFA.x);
  int L = int(Lf + .5); vec4 T = uTile[L];
  float tw = (!roof && vFB.z > 0.) ? vFB.z * 4. : T.x;
  float th = roof ? T.y : (inG ? gH : T.y);
  float y0 = (inG || roof) ? 0. : gH;
  vec2 uv = vec2(vFP.x / tw, (vFP.y - y0) / th), k = vec2(1. / tw, 1. / th);
  vec2 gx = dFdx(vFP.xy) * k, gy = dFdy(vFP.xy) * k;
  vec4 tx = textureGrad(uFacD, vec3(uv, Lf), gx, gy), tn = textureGrad(uFacN, vec3(uv, Lf), gx, gy);
  vec4 M = uMat[L];
  if (!roof && !inG && vFP.y > H - par) { float cop = step(H - .22, vFP.y); tx = vec4(uWall[int(vFA.x + .5)] * (1. + .14 * cop), 0.); tn = vec4(.5, .5, 1., 1.); }
  fGlass = tx.a;
  diffuseColor.rgb = tx.rgb * (roof ? mix(vec3(1.), vColor.rgb, .35) : mix(vColor.rgb, vec3(1.), fGlass)); diffuseColor.a = 1.;
  fRough = mix(M.x, .06, fGlass); fMetal = mix(M.y, .15, fGlass); fNrm = tn.xyz * 2. - 1.;
  vec2 cu = uv * T.zw, cell = floor(cu), fw = fwidth(cu); float far = smoothstep(.3, .8, max(fw.x, fw.y)), seed = vFB.y + Lf * 13.;
  float on = mix(step(fHash(vec3(cell, seed)), M.z * (.35 + 1.3 * fHash(vec3(cell.y, seed, 7.1)))), M.z, far);
  vec3 lamp = mix(fHash(vec3(seed, cell.y, 3.3)) < M.w ? vec3(1., .62, .28) : vec3(.62, .74, 1.), mix(vec3(.62, .74, 1.), vec3(1., .62, .28), M.w), far);
  fEmis = lamp * fGlass * on * uNight * mix(.6 + .6 * fHash(vec3(cell.yx, seed + 5.)), .55, far) * .42; }`).replace("#include <color_fragment>","").replace("#include <roughnessmap_fragment>","float roughnessFactor = fRough;").replace("#include <metalnessmap_fragment>","float metalnessFactor = fMetal;").replace("#include <normal_fragment_maps>","{ vec3 mapN = fNrm; mapN.xy *= 1.15; normal = normalize(normalize(vFT) * mapN.x + normalize(vFBi) * mapN.y + normal * mapN.z); }").replace("#include <emissivemap_fragment>","totalEmissiveRadiance = fEmis;")},"building-"+i),t}function BT(){let i=[],t=[],e=(s,o,a,l)=>{i.push(...s,...o,...a,...s,...a,...l),t.push(0,0,0,0,0,0)},n=(s,o,a)=>{i.push(...s,...o,...a),t.push(1,1,1)};e([-.5,0,.5],[.5,0,.5],[.5,1,0],[-.5,1,0]),e([.5,0,-.5],[-.5,0,-.5],[-.5,1,0],[.5,1,0]),n([.5,0,.5],[.5,0,-.5],[.5,1,0]),n([-.5,0,-.5],[-.5,0,.5],[-.5,1,0]);let r=new Pt;return r.setAttribute("position",new ct(i,3)),r.setAttribute("uv",new ct(new Array(i.length/3*2).fill(0),2)),r.setAttribute("aKind",new ct(t,1)),r.computeVertexNormals(),r}function OT(){let t=[],e=(h,u,f)=>t.push(...h,...u,...f),n=[-.5,0,.5],r=[.5,0,.5],s=[.5,0,-.5],o=[-.5,0,-.5],a=[-.5+.5,1,0],l=[.5-.5,1,0];e(n,r,l),e(n,l,a),e(s,o,a),e(s,a,l),e(r,s,l),e(o,n,a);let c=new Pt;return c.setAttribute("position",new ct(t,3)),c.setAttribute("uv",new ct(new Array(t.length/3*2).fill(0),2)),c.setAttribute("aKind",new ct(new Array(t.length/3).fill(0),1)),c.computeVertexNormals(),c}var zT=ll(512,512,(i,t,e)=>{let n=Gh(4242);i.fillStyle="#d6d2cc",i.fillRect(0,0,t,e);let r=e/20,s=t/13.33;for(let o=0;o<20;o++){let a=o%2*s/2;for(let l=-s;l<t+s;l+=s){let c=200+n()*50|0;i.fillStyle=`rgb(${c},${c-4},${c-8})`,i.fillRect(l+a+1,o*r+1,s-2,r-2)}i.fillStyle="rgba(0,0,0,.35)",i.fillRect(0,o*r+r-3,t,3)}}),kT=(()=>{let i=document.createElement("canvas");i.width=i.height=256;let t=i.getContext("2d"),e=t.createImageData(256,256);for(let n=0;n<256;n++)for(let r=0;r<256;r++){let s=n/256*20%1,o=(r/256*13.33+Math.floor(n/256*20)%2*.5)%1,a=s*.8+(o<.04||o>.96?-.25:0)+.1,l=(n*256+r)*4;e.data[l]=e.data[l+1]=e.data[l+2]=pi(a,0,1)*255,e.data[l+3]=255}return t.putImageData(e,0,0),G_(H_(i,2.2))})();function HT(){let i=new Ue({map:zT,normalMap:kT,roughness:.74,metalness:0,envMapIntensity:.5});return i.name="pitched-roof",Be(i,t=>{t.vertexShader=t.vertexShader.replace("#include <common>",`#include <common>
attribute float aKind; attribute vec4 aRf; attribute vec3 aWall;
varying float vKind; varying vec3 vWallC; varying vec2 vRuv;`).replace("#include <begin_vertex>",`#include <begin_vertex>
{ vec3 rsc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  if (aKind > .5) { transformed.x = sign(position.x) * (.5 - aRf.x / rsc.x); transformed.z = position.z * (1. - 2. * aRf.x / rsc.z); }
  vec3 rlp = transformed * rsc; vKind = aKind; vWallC = aWall;
  vRuv = aKind < .5 ? vec2(rlp.x, (.5 - abs(position.z)) * 2. * sqrt(rsc.z * rsc.z * .25 + rsc.y * rsc.y)) : vec2(rlp.z, rlp.y);
  vMapUv = vRuv / 4.; vNormalMapUv = vMapUv; }`),t.fragmentShader=t.fragmentShader.replace("#include <common>",`#include <common>
varying float vKind; varying vec3 vWallC; varying vec2 vRuv;`).replace("#include <color_fragment>","if (vKind > .5) { diffuseColor.rgb = vWallC * (fract(vRuv.y / .18) < .16 ? .86 : 1.); } else diffuseColor.rgb *= vColor.rgb;").replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
if (vKind > .5) normal = nonPerturbedNormal;`)},"pitched-roof"),i}function $0(i,t,e,n,r){let s=new Ue({map:i,normalMap:t||null,roughness:n,metalness:0,envMapIntensity:.5});return Be(s,o=>{o.vertexShader=o.vertexShader.replace("#include <uv_vertex>",`#include <uv_vertex>
vMapUv = (instanceMatrix * vec4(position, 1.)).xz / ${e.toFixed(1)};
${t?"vNormalMapUv = vMapUv;":""}`)},"ground-"+r),s}function m1(i){let t=[],e=[],n=[],s=1*Math.sin(Math.PI/i);for(let a=0;a<i;a++){let l=a/i*Math.PI*2,c=(a+1)/i*Math.PI*2,h=(l+c)/2,u=Math.cos(l)*.5,f=-Math.sin(l)*.5,d=Math.cos(c)*.5,p=-Math.sin(c)*.5,v=Math.cos(h),g=-Math.sin(h),m=a*s,w=(a+1)*s,M=[[u,0,f,m],[d,0,p,w],[d,1,p,w],[u,1,f,m]];for(let _ of[0,1,2,0,2,3]){let x=M[_];t.push(x[0],x[1],x[2]),e.push(v,0,g),n.push(x[3],s)}t.push(0,1,0,u,1,f,d,1,p),e.push(0,1,0,0,1,0,0,1,0),n.push(0,0,0,0,0,0)}let o=new Pt;return o.setAttribute("position",new ct(t,3)),o.setAttribute("normal",new ct(e,3)),o.setAttribute("uv",new ct(n,2)),o}var _1=[],y1=[],Kd={meshes:0,instances:0},en=class{constructor(t,e,n,{cell:r=2e3,dist:s=null,cast:o=!0,recv:a=!0,attrs:l={},castDist:c=null,lo:h=null,loDist:u=0}={}){Object.assign(this,{name:t,geo:e,mat:n,cell:r,dist:s,cast:o,recv:a,attrs:l,castDist:c,lo:h,loDist:u,cells:new Map,n:0}),_1.push(this)}add(t,e,n,r,s,o,a,l,c){let h=Math.floor((t+1e5)/this.cell)*8192+Math.floor((n+1e5)/this.cell),u=this.cells.get(h);if(!u){u={t:[],c:[],a:{}};for(let f in this.attrs)u.a[f]=[];this.cells.set(h,u)}u.t.push(t,e,n,r,s,o,a),u.c.push(l?l.r:1,l?l.g:1,l?l.b:1);for(let f in this.attrs){let d=c&&c[f],p=this.attrs[f];for(let v=0;v<p;v++)u.a[f].push(d?d[v]:0)}this.n++}finish(){let t=new Gt,e=new _e,n=new bn,r=new L,s=new L,o=new ot;for(let a of this.cells.values()){let l=a.t.length/7,c=Object.keys(this.attrs).length?this.geo.clone():this.geo,h=new ar(c,this.mat,l);for(let u=0;u<l;u++){let f=u*7;r.set(a.t[f],a.t[f+1],a.t[f+2]),s.set(a.t[f+4],a.t[f+5],a.t[f+6]),e.setFromEuler(n.set(0,a.t[f+3],0)),h.setMatrixAt(u,t.compose(r,e,s)),h.setColorAt(u,o.setRGB(a.c[u*3],a.c[u*3+1],a.c[u*3+2]))}for(let u in this.attrs)c.setAttribute(u,new ci(new Float32Array(a.a[u]),this.attrs[u]));h.computeBoundingSphere(),h.frustumCulled=!0,h.castShadow=this.cast,h.receiveShadow=this.recv,h.matrixAutoUpdate=!1,h.name=this.name,ge.add(h),Kd.meshes++,Kd.instances+=l,(this.dist||this.castDist)&&y1.push({mesh:h,x:h.boundingSphere.center.x,z:h.boundingSphere.center.z,r:h.boundingSphere.radius,dist:this.dist||1e9,castDist:this.cast?this.castDist:null,hi:this.geo,lo:this.lo,loDist:this.loDist})}this.cells=null}};function M1(){for(let i of _1)i.cells&&i.finish()}function b1(i){let t=we.detail[we.level];for(let e of y1){let n=Math.hypot(i.x-e.x,i.z-e.z)-e.r;if(e.mesh.visible=n<e.dist*t,e.castDist&&(e.mesh.castShadow=n<e.castDist*t),e.lo){let r=n<e.loDist*t?e.hi:e.lo;e.mesh.geometry!==r&&(e.mesh.geometry=r)}}}var Z0=new Xe(1,1,1).translate(0,.5,0),g1=v1("box"),x1=v1("prism"),K0={grass:Yi(512,"vec4 bake(vec2 uv){ float h = fbmP(uv*48., 48., 5)*.6 + (1.-worleyP(uv*70., 70.))*.4; return vec4(mix(vec3(.035,.06,.016), vec3(.09,.135,.035), h), 1.); }",{srgb:!0}),paving:Yi(512,"vec4 bake(vec2 uv){ vec2 g = fract(uv*8.); float j = step(.03, g.x)*step(.03, g.y); float n = fbmP(uv*32., 32., 4); return vec4(vec3(.36,.35,.33)*(.8+.3*n)*(.75+.25*j), 1.); }",{srgb:!0}),asphalt:Yi(512,"vec4 bake(vec2 uv){ float n = fbmP(uv*64., 64., 5); float s = step(.93, h21(floor(uv*512.))); return vec4(vec3(.05,.052,.055)*(.8+.4*n) + s*.04, 1.); }",{srgb:!0})},Zd={aFac:4,aFac2:4,aFac3:2},Le={big:new en("buildings",Z0,g1,{cell:2e3,attrs:Zd}),small:new en("houses",Z0,g1,{cell:1500,dist:9e3,attrs:Zd,castDist:2500}),oct:new en("octagonal towers",m1(8),x1,{cell:3e3,attrs:Zd}),round:new en("round towers",m1(20),x1,{cell:3e3,attrs:Zd}),gable:new en("gable roofs",BT(),HT(),{cell:1500,dist:9e3,attrs:{aRf:4,aWall:3},castDist:2500}),hip:new en("hip roofs",OT(),null,{cell:1500,dist:9e3,attrs:{aRf:4,aWall:3},castDist:2500}),lawn:new en("lawns",new Li(1,1).rotateX(-Math.PI/2),$0(K0.grass,null,9,.95,"lawn"),{cell:1500,dist:12e3,cast:!1}),pave:new en("paving",new Li(1,1).rotateX(-Math.PI/2),$0(K0.paving,null,12,.88,"pave"),{cell:2e3,dist:12e3,cast:!1}),asphalt:new en("parking",new Li(1,1).rotateX(-Math.PI/2),$0(K0.asphalt,null,16,.9,"asph"),{cell:2e3,dist:12e3,cast:!1}),plant:new en("rooftop plant",Z0,Be(new Ue({color:16777215,roughness:.7,metalness:.35})),{cell:1e3,dist:3500,castDist:1200}),mast:new en("spires",new $e(.35,1,1,8).translate(0,.5,0),Be(new Ue({color:11843773,roughness:.35,metalness:.8})),{cell:3e3})};Le.hip.mat=Le.gable.mat;function pl(i,t){let e=i.index?i.toNonIndexed():i.clone(),n=e.attributes.position,r=new Float32Array(n.count*3);for(let s=0;s<n.count;s++){let[o,a,l]=t(n.getX(s),n.getY(s),n.getZ(s));r[s*3]=o,r[s*3+1]=a,r[s*3+2]=l}return e.setAttribute("color",new le(r,3)),e.computeVertexNormals(),e}function ml(i){let t=[],e=[],n=[];for(let s of i){let o=s.attributes.position,a=s.attributes.normal,l=s.attributes.color;for(let c=0;c<o.count;c++)t.push(o.getX(c),o.getY(c),o.getZ(c)),e.push(a.getX(c),a.getY(c),a.getZ(c)),n.push(l.getX(c),l.getY(c),l.getZ(c))}let r=new Pt;return r.setAttribute("position",new ct(t,3)),r.setAttribute("normal",new ct(e,3)),r.setAttribute("color",new ct(n,3)),r}var E1=()=>[.075,.06,.045];function J0(i,t,e,n,r,s=.85){let o=new $r(i,r).scale(1,s,1).translate(t,e,n).toNonIndexed(),a=o.attributes.position,l=new Float32Array(a.count*3),c=new Float32Array(a.count*3);for(let h=0;h<a.count;h++){let u=a.getX(h)-t,f=(a.getY(h)-e)/s,d=a.getZ(h)-n,p=Math.hypot(u,f,d)||1;c[h*3]=u/p,c[h*3+1]=f/p,c[h*3+2]=d/p;let v=.55+.45*Math.min(1,Math.max(0,f/i*.5+.6));l[h*3]=.07*v,l[h*3+1]=.12*v,l[h*3+2]=.04*v}return o.setAttribute("color",new le(l,3)),o.setAttribute("normal",new le(c,3)),o}function GT(){let i=pl(new $e(.17,.28,3.6,5,1,!0).translate(0,1.8,0),E1);return ml([i,J0(2.8,0,6.2,0,1),J0(1.9,1.2,5,.6,0)])}function VT(){let i=pl(new $e(.14,.26,4,5,1,!0).translate(0,2,0),E1),t=(e,n,r)=>pl(new hi(e,n,7,1,!0).translate(0,r,0),(s,o)=>{let a=.6+.4*Math.min(1,Math.max(0,(o-2)/12));return[.035*a,.07*a,.035*a]});return ml([i,t(2.7,8,5.6),t(1.7,6,10.2)])}function WT(){let i=(t,e)=>pl(t,()=>e);return ml([i(new Xe(1.78,.62,4.4).translate(0,.62,0),[1,1,1]),i(new Xe(1.6,.5,2.3).translate(0,1.18,.2),[.12,.14,.16]),i(new Xe(1.66,.3,3.9).translate(0,.2,0),[.06,.06,.06])])}function XT(){let i=(t,e)=>pl(t,()=>e);return ml([i(new Xe(2.5,2.7,13.6).translate(0,2.55,1.4),[1,1,1]),i(new Xe(2.5,2.9,2.4).translate(0,1.95,-6.7),[.8,.8,.82]),i(new Xe(2.4,.6,16).translate(0,.5,0),[.08,.08,.08])])}var j0=(i,t,e)=>Be(new Ue({vertexColors:!0,roughness:i,metalness:t}),null,e),S1=j0(.9,0,"vc"),gr={tree:new en("street trees",GT(),S1,{cell:1e3,dist:3200,castDist:900,lo:ml([J0(3,.3,5.8,.2,0,.95)]),loDist:800}),conifer:new en("conifers",VT(),S1,{cell:1e3,dist:3200,castDist:900,lo:ml([pl(new hi(2.6,12.5,5,1,!0).translate(0,7.2,0),()=>[.03,.06,.032])]),loDist:800}),car:new en("parked cars",WT(),j0(.32,.55,"vc-car"),{cell:1e3,dist:2200,castDist:350}),truck:new en("trucks",XT(),j0(.5,.3,"vc-truck"),{cell:1500,dist:4e3,castDist:800})},w1=[new ot(1,1,1),new ot(1.15,1.1,.85),new ot(.85,1,.9),new ot(1.25,1.12,.8),new ot(.9,.95,1.05)];function xr(i,t,e,n,r,s=!1){let o=w1[Math.floor(r.f()*w1.length)];(s?gr.conifer:gr.tree).add(i,t,e,r.f()*Math.PI*2,n,n*(.85+r.f()*.35),n,o)}var Je={boxes:new Map,key:(i,t)=>(i+4096)*8192+(t+4096),n:{blocks:0,buildings:0,houses:0,terraces:0,towers:0},streets:[],lights:null},nn={plate:.12,block:.2,lot:.24,drive:.28};function T1(){let{cx:i,cz:t,pitch:e}=je,n=58,r=new di(777),s=(V,Y,I)=>new ot(V,Y,I),o=s(1,1,1),a=(V,Y=.06)=>s(V.r*(1+r.range(-Y,Y)),V.g*(1+r.range(-Y,Y)),V.b*(1+r.range(-Y,Y))),l=[s(1,.98,.94),s(.95,.93,.9),s(1,.96,.88),s(.9,.9,.92),s(.98,.94,.86)],c=[s(1,.95,.84),s(1,.86,.66),s(1,.8,.72),s(.92,.92,.92),s(.82,.88,.96),s(.86,.93,.82),s(1,1,1),s(.96,.9,.78)],h=[s(1,1,1),s(1,.96,.86),s(.98,.94,.74),s(.86,.87,.88),s(.72,.8,.88),s(.78,.86,.76),s(.92,.86,.76),s(.8,.76,.7),s(.62,.66,.7)],u=[s(.44,.18,.11),s(.13,.13,.14),s(.26,.17,.12),s(.17,.19,.22),s(.36,.15,.1),s(.1,.1,.11),s(.32,.29,.25)],f=[15264492,12172737,1842979,9051416,2375283,12890746,15921908,5002588,3099962].map(V=>new ot(V)),d=()=>r.chance(.12)?s(.95,.9,.62):s(r.range(.8,1),r.range(.88,1.05),r.range(.75,.92)),p=["res_brick","res_render","res_modern","res_yellow"],v=V=>V==="res_render"?r.pick(c):a(o,.07),g=(V,Y)=>{let I=Y.tileW/4,X=Math.max(1,Math.round(V/I));return V/X},m=(V,Y,I,X,rt,R,E,F=0)=>{let z=Je.key(V,Y),H=Je.boxes.get(z);H||(H=[],Je.boxes.set(z,H)),H.push({x:I,z:X,w:rt,d:R,h:E,r:F})},w=new Map,M=(V,Y)=>V*65536+Y;for(let V of Ro)for(let[Y,I]of V.pts){let X=M(Math.floor(Y/100),Math.floor(I/100));w.has(X)||w.set(X,[]),w.get(X).push(Y,I,V.width)}let _=(V,Y,I)=>{let X=Math.floor(V/100),rt=Math.floor(Y/100),R=Math.ceil((I+40)/100);for(let E=X-R;E<=X+R;E++)for(let F=rt-R;F<=rt+R;F++){let z=w.get(M(E,F));if(z){for(let H=0;H<z.length;H+=3)if(Math.hypot(z[H]-V,z[H+1]-Y)<I+z[H+2]/2+8)return!0}}return!1},x=(V,Y,I,X,rt,R,E)=>{let F=De[E.fac],z=De[E.gf||E.fac],H=De[E.roof||"roof_gravel"],nt=De[E.frontL||E.gf||E.fac],ht=E.gH||0,$=E.par===void 0?1.1:E.par,j=E.y0||0,gt=ht+(E.floors||0)*F.storey+$;return(E.small?Le.small:Le.big).add(I,j,X,0,rt,gt,R,E.tint||o,{aFac:[F.i,z.i,ht,H.i],aFac2:[$,r.int(0,977),E.bayX||g(rt,F),E.bayZ||g(R,F)],aFac3:[E.front||0,nt.i]}),m(V,Y,I,X,rt,R,j+gt),Je.n.buildings++,j+gt},b=(V,Y,I,X,rt,R,E)=>{let F=De[R.fac],z=De[R.gf||R.fac],H=De[R.roof||"roof_dark"],nt=R.gH||0,ht=R.par===void 0?1.2:R.par,$=R.y0||0,j=nt+R.floors*F.storey+ht,gt=rt*Math.sin(Math.PI/E),Tt=gt/Math.max(1,Math.round(gt/(F.tileW/4)));return(E===8?Le.oct:Le.round).add(I,$,X,0,rt,j,rt,R.tint||o,{aFac:[F.i,z.i,nt,H.i],aFac2:[ht,r.int(0,977),Tt,Tt],aFac3:[0,z.i]}),m(V,Y,I,X,rt,rt,$+j,rt/2),Je.n.buildings++,$+j},S=(V,Y,I,X,rt,R)=>{for(let E=0;E<R;E++){let F=r.range(1.6,4.2);Le.plant.add(V+r.range(-.5,.5)*Math.max(0,I-F-2),rt,Y+r.range(-.5,.5)*Math.max(0,X-F-2),0,F,r.range(1.1,2.6),F*r.range(.6,1.4),a(s(.66,.68,.7),.1))}},y=(V,Y,I,X)=>gr.car.add(V,nn.plate,Y,I,1,1,1,X||r.pick(f)),T=(V,Y,I,X,rt=nn.block,R)=>Le.lawn.add(V,rt,Y,0,I,1,X,R||d()),A=(V,Y,I,X,rt=nn.block,R)=>Le.pave.add(V,rt,Y,0,I,1,X,R||a(o,.06)),P=(V,Y,I,X,rt=nn.block)=>Le.asphalt.add(V,rt,Y,0,I,1,X,a(s(.85,.85,.85),.05)),N=(V,Y)=>{let I=dl.uWall.value[De[V].i];return s(I.x*Y.r,I.y*Y.g,I.z*Y.b)},U=(V,Y,I,X,rt,R,E,F,z,H=.45,nt=!1)=>{let ht=rt/2*Math.tan(E*wn);return(nt?Le.hip:Le.gable).add(V,Y,I,R,X+2*H,ht,rt+2*H,F,{aRf:[H,0,0,0],aWall:[z.r,z.g,z.b]}),Y+ht},D=(V,Y,I,X,rt=2.2)=>Le.mast.add(V,Y,I,0,rt,X,rt,o),O=(V,Y,I,X,rt,R,E)=>{let F=r.weighted([["box",7],["oct",1.3],["round",1]]),z=F==="box"?r.pick(["cw_blue","cw_dark","cw_green","cw_blue","office_ribbon","office_grid","cw_green","cw_bronze"]):r.pick(["cw_blue","cw_green","cw_dark","cw_bronze"]),H=z.startsWith("cw")?a(o,.05):r.pick(l);if(E){let Ft=r.pick(["office_stone","office_grid","office_ribbon","office_stone"]),Qt=x(V,Y,I,X,rt-2,R-2,{fac:Ft,gf:"gf_shop",gH:5.5,floors:2+r.int(0,2),par:1.2,tint:r.pick(l)});S(I,X,rt-2,R-2,Qt,3)}else A(I,X,rt,R,nn.block+.02,s(1.1,1.08,1.04));let nt=Math.min(Math.max(Math.min(rt,R)-r.range(8,22),26),56),ht=Math.min(Math.max(nt*r.range(.78,1.12),24),R-6);nt=Math.min(nt,rt-6);let $=22+Math.round(56*Math.pow(r.f(),1.7)),j=$>44&&r.chance(.65)?[[.58,1],[.26,.86],[.16,.7]]:$>30&&r.chance(.4)?[[.72,1],[.28,.82]]:[[1,1]],gt=0,Tt=$;j.forEach(([Ft,Qt],k)=>{let bt=k===j.length-1?Tt:Math.round($*Ft);Tt-=bt;let st={y0:gt,fac:z,gf:k===0?"gf_lobby":z,gH:k===0?6:0,floors:bt,par:1.2,roof:"roof_dark",tint:H};gt=(F==="box"?x(V,Y,I,X,nt*Qt,ht*Qt,st):b(V,Y,I,X,Math.min(nt,ht)*Qt,st,F==="oct"?8:20))-1.2});let _t=j[j.length-1][1],yt=Math.min(nt,ht)*_t*r.range(.45,.62),At=F==="box"?x(V,Y,I,X,nt*_t*r.range(.5,.7),ht*_t*r.range(.5,.7),{y0:gt,fac:"office_grid",floors:2,par:.8,tint:r.pick(l)}):b(V,Y,I,X,yt,{y0:gt,fac:"office_grid",floors:2,par:.8,roof:"roof_gravel",tint:r.pick(l)},F==="oct"?8:20);gt>200&&r.chance(.35)?D(I,At,X,gt*r.range(.08,.16)):r.chance(.3)&&Le.mast.add(I+r.range(-4,4),At,X+r.range(-4,4),0,.9,r.range(12,30),.9,o),Je.n.towers++},q=(V,Y,I,X,rt,R)=>{x(V,Y,I,X,112,112,{fac:"office_stone",gf:"gf_shop",gH:6,floors:3,par:1.2,tint:r.pick(l)});let E=r.pick(["cw_blue","cw_green","cw_dark"]),F=a(o,.04),z=Math.round((rt-6)/4),H=0,nt=z,ht=r.range(60,66);[[.56,1],[.28,.8],[.16,.62]].forEach(([$,j],gt)=>{let Tt=gt===2?nt:Math.round(z*$);nt-=Tt;let _t={y0:H,fac:E,gf:gt===0?"gf_lobby":E,gH:gt===0?6:0,floors:Tt,par:1.4,roof:"roof_dark",tint:F};H=(R==="box"?x(V,Y,I,X,ht*j,ht*j,_t):b(V,Y,I,X,ht*j,_t,R==="oct"?8:20))-1.4}),D(I,H+1.4,X,rt*.16,3),Je.n.towers++},W=(V,Y,I,X,rt,R,E,F,z)=>{let H=x(V,Y,I,X,rt,R,{fac:E,gf:"gf_shop",gH:5,floors:F,par:1.2,tint:z,roof:r.pick(["roof_gravel","roof_dark"])});S(I,X,rt,R,H,1+r.int(0,2))},tt=(V,Y,I,X)=>{let rt=r.f(),R=rt<.35?[[I,X,116,116]]:rt<.75?r.chance(.5)?[[I-29,X,58,116],[I+29,X,58,116]]:[[I,X-29,116,58],[I,X+29,116,58]]:[[I-29,X-29,58,58],[I+29,X-29,58,58],[I-29,X+29,58,58],[I+29,X+29,58,58]];for(let[E,F,z,H]of R){let nt=r.f();if(z>=50&&H>=50&&nt<.62)O(V,Y,E,F,z,H,r.chance(.7));else if(nt<.92)W(V,Y,E,F,z-2,H-2,r.pick(["office_stone","office_ribbon","office_grid","res_brick","res_yellow"]),6+r.int(0,12),r.pick(l));else{A(E,F,z,H,nn.block+.02,s(1.12,1.1,1.05));for(let ht=0;ht<4;ht++)xr(E+r.range(-z/2+5,z/2-5),nn.block,F+r.range(-H/2+5,H/2-5),r.range(.8,1.05),r)}}},Z=(V,Y,I,X,rt,R)=>{let E=r.range(13,17),F=rt<2200?6:5,z=rt<2200?10:8,H=[r.pick(p),r.pick(p)],nt=r.chance(.6),ht=[[I,X-n+E/2,n*2,"x",2],[I,X+n-E/2,n*2,"x",1],[I-n+E/2,X,n*2-2*E,"z",4],[I+n-E/2,X,n*2-2*E,"z",3]];for(let[j,gt,Tt,_t,yt]of ht){let At=-Tt/2;for(;At<Tt/2-4;){let Ft=Math.min(r.range(16,34),Tt/2-At);Tt/2-At-Ft<10&&(Ft=Tt/2-At);let Qt=At+Ft/2;if(At+=Ft,r.chance(.05))continue;let k=_t==="x"?j+Qt:j,bt=_t==="x"?gt:gt+Qt,st=_t==="x"?Ft-.2:E,St=_t==="x"?E:Ft-.2;if(R&&_(k,bt,Math.hypot(st,St)/2))continue;let Et=H[r.chance(.5)?0:1],dt=F+r.int(0,z-F),Ut=x(V,Y,k,bt,st,St,{fac:Et,gf:"gf_res",gH:3.6,frontL:nt?"gf_shop":"gf_res",front:yt,floors:dt,par:1,tint:v(Et),roof:r.pick(["roof_gravel","roof_dark","roof_gravel"])});r.chance(.3)&&S(k,bt,st,St,Ut,1+r.int(0,1))}}let $=n*2-2*E-2;if(r.chance(.65)){T(I,X,$,$);for(let j=0;j<3+r.int(0,4);j++)xr(I+r.range(-$/2+4,$/2-4),nn.block,X+r.range(-$/2+4,$/2-4),r.range(.8,1.1),r)}else{P(I,X,$,$);for(let j=0;j<12;j++)y(I+r.range(-$/2+4,$/2-4),X+r.range(-$/2+4,$/2-4),r.chance(.5)?0:Math.PI/2)}},at=(V,Y,I,X)=>{T(I,X,116,116);let rt=r.range(24,32),R=rt*r.range(.8,1.1),E=r.pick(["res_modern","res_render","res_brick","res_modern"]);x(V,Y,I+r.range(-12,12),X+r.range(-12,12),rt,R,{fac:E,gf:"gf_res",gH:4.2,floors:16+r.int(0,20),par:1.2,tint:v(E)});for(let F=0;F<10;F++){let z=r.range(0,Ni),H=r.range(26,52);xr(I+Math.cos(z)*H,nn.block,X+Math.sin(z)*H,r.range(.8,1.15),r)}Je.n.towers++},lt=(V,Y,I,X,rt)=>{let R=r.range(2.5,5),E=r.range(10,13),F=r.range(5.6,7.2),z=r.pick([2,3,3,4]),H=r.chance(.55),nt=r.chance(.55),ht=nt?"row_brick":"row_paint",$=nt?"gf_row_brick":"gf_row_paint",j=n-R-E/2,gt=nt?a(o,.08):r.pick(c),Tt=r.pick(u),_t=N(ht,gt);T(I,X,116,116);let yt=[[I,X-j,n*2-2*R,"x",2],[I,X+j,n*2-2*R,"x",1],[I-j,X,n*2-2*(R+E)-8,"z",4],[I+j,X,n*2-2*(R+E)-8,"z",3]];for(let[Ft,Qt,k,bt,st]of yt){let St=-k/2;for(;St<k/2-2*F;){let Et=r.chance(.12),dt=Et?1:4+r.int(0,5),Ut=Et?r.range(16,22):dt*F;if(St+Ut>k/2&&(dt=Math.floor((k/2-St)/F),Ut=dt*F,dt<2))break;let Ht=St+Ut/2;St+=Ut+(r.chance(.4)?r.range(3,6):0);let Me=bt==="x"?Ft+Ht:Ft,de=bt==="x"?Qt:Qt+Ht,Fn=bt==="x"?Ut:E,ri=bt==="x"?E:Ut;if(rt&&_(Me,de,Ut/2+E))continue;if(Et){let Bi=r.pick(p);x(V,Y,Me,de,Fn,ri,{fac:Bi,gf:"gf_res",frontL:"gf_shop",front:st,gH:4.2,floors:3+r.int(0,1),par:1,tint:v(Bi)});continue}let Uo=F/2,ji=x(V,Y,Me,de,Fn,ri,{fac:ht,gf:$,gH:3,floors:z-1,par:H?0:.9,tint:gt,roof:"roof_dark",small:!0,bayX:Uo,bayZ:Uo});H&&U(Me,ji,de,Ut,E,bt==="x"?0:Math.PI/2,r.range(32,40),Tt,_t,.3),Je.n.terraces++}}let At=n*2-2*(R+E)-4;for(let Ft=0;Ft<4+r.int(0,5);Ft++)xr(I+r.range(-At/2+3,At/2-3),nn.block,X+r.range(-At/2+3,At/2-3),r.range(.7,1.1),r)},Bt=(V,Y,I,X,rt,R)=>{let E=(V*7+Y*3&1)===0,F=r.range(18,24)*(rt?1.35:1),z=Math.max(3,Math.floor(116/F)),H=116/z,nt=(ht,$)=>E?[I+ht,X+$]:[I+$,X+ht];T(I,X,116,116,nn.block,d());for(let ht of[-1,1])for(let $=0;$<z;$++){if(rt&&r.chance(.3))continue;let j=-n+H*($+.5),[gt,Tt]=nt(j,ht*n/2);if(R&&_(gt,Tt,H))continue;r.chance(.5)&&T(gt,Tt,E?H-.4:n-.4,E?n-.4:H-.4,nn.lot,d());let _t=Math.min(H-4.5,r.range(10,15)),yt=r.range(8,12),At=r.range(6,9),Ft=r.chance(.55)?2:1,[Qt,k]=nt(j+r.range(-1,1),ht*(n-At-yt/2)),bt=E?_t:yt,st=E?yt:_t,St=E?ht>0?1:2:ht>0?3:4,Et=r.pick(h),dt=_t/4,Ut=yt/Math.max(2,Math.round(yt/3)),Ht=x(V,Y,Qt,k,bt,st,{fac:"house_siding",gf:"gf_house_side",frontL:"gf_house",front:St,gH:3.1,floors:Ft-1,par:0,tint:Et,small:!0,bayX:E?dt:Ut,bayZ:E?Ut:dt});U(Qt,Ht,k,_t,yt,E?0:Math.PI/2,r.range(28,40),r.pick(u),N("house_siding",Et),.45,r.chance(.3)),Je.n.houses++;let Me=r.chance(.5)?-1:1,de=j+Me*(_t/2+3.2);if(r.chance(.45)&&Math.abs(de)+3.1<n){let[ji,Bi]=nt(de,ht*(n-At-3.4)),pu=x(V,Y,ji,Bi,E?6.2:6.6,E?6.6:6.2,{fac:"house_siding",gf:"gf_house_side",frontL:"gf_garage",front:St,gH:3,floors:0,par:0,tint:Et,small:!0,bayX:E?1.55:1.65,bayZ:E?1.65:1.55});U(ji,pu,Bi,6.6,6.2,E?Math.PI/2:0,r.range(22,30),r.pick(u),N("house_siding",Et),.3)}let Fn=Math.abs(de)+3.1<n?de:j-Me*(_t/2+2),[ri,Uo]=nt(Fn,ht*(n-(At+6)/2));if(A(ri,Uo,E?3.4:At+6,E?At+6:3.4,nn.drive,s(.95,.95,.94)),r.chance(.5)){let[ji,Bi]=nt(Fn,ht*(n-2.8));gr.car.add(ji,nn.drive,Bi,E?Math.PI/2:0,1,1,1,r.pick(f))}for(let ji=0;ji<r.int(0,2);ji++){let[Bi,Bo]=nt(j+r.range(-H/2+2,H/2-2),ht*r.range(3,n-At-yt-2));xr(Bi,nn.lot,Bo,r.range(.7,1.2),r,r.chance(.25))}}},Ct=(V,Y,I,X,rt)=>{P(I,X,116,116);let R=r.chance(.5)?[[I-29,X,52,r.range(70,104)],[I+29,X,52,r.range(60,100)]]:[[I+r.range(-6,6),X+r.range(-6,6),r.range(64,104),r.range(50,100)]];for(let[E,F,z,H]of R)if(!(rt&&_(E,F,Math.hypot(z,H)/2))&&(x(V,Y,E,F,z,H,{fac:"ind_metal",gf:"gf_dock",gH:r.range(4.6,5.6),floors:1,par:.7,roof:"roof_light",tint:r.pick([s(1,1,1),s(.86,.92,1),s(1,.97,.9),s(.8,.84,.86)])}),H/2+11<n))for(let nt=0;nt<r.int(0,3);nt++)gr.truck.add(E+r.range(-z/2+10,z/2-10),nn.block,F+(H/2+9)*(r.chance(.5)?-1:1),0,1,1,1,r.pick([s(1,1,1),s(.9,.2,.15),s(.2,.35,.7)]));for(let E=0;E<10;E++)y(I+r.range(-50,50),X+r.range(-50,50),r.chance(.5)?0:Math.PI/2)},ae=(V,Y,I)=>{T(V,Y,116,116,nn.block,s(.95,1.05,.9));for(let X=0;X<(I?26:14);X++)xr(V+r.range(-54,54),nn.block,Y+r.range(-54,54),r.range(.8,1.4),r,r.chance(.2));A(V,Y,116,4,nn.lot,s(1.05,1.02,.95)),A(V,Y,4,116,nn.lot,s(1.05,1.02,.95))},ie=(V,Y,I,X,rt)=>{for(let[R,E]of[["x",-1],["x",1],["z",-1],["z",1]]){for(let F=-52;F<=52;F+=5.9){if(!r.chance(I))continue;let z=E*65.2,H=R==="x"?V+F:V+z,nt=R==="x"?Y+z:Y+F;rt&&_(H,nt,3)||y(H,nt,R==="x"?Math.PI/2:0)}if(X)for(let F=-54+r.range(0,X);F<=54;F+=X*r.range(.85,1.15)){let z=E*61,H=R==="x"?V+F:V+z,nt=R==="x"?Y+z:Y+F;rt&&_(H,nt,3)||xr(H,nn.plate,nt,r.range(.75,1),r)}}},ee={CBD:0,INNER:1,URBAN:2,SUBURB:3,IND:4},it={"0,0":[520,"box"],"1,0":[455,"round"],"-1,1":[420,"oct"],"2,-1":[380,"box"],"-2,-1":[405,"round"]},ft=Math.ceil((je.r+1800)/e),wt=[];for(let V=-ft;V<=ft;V++)for(let Y=-ft;Y<=ft;Y++){let I=i+V*e,X=t+Y*e,rt=Math.hypot(V,Y)*e,R=Math.atan2(Y,V);if(rt>$i(R)-70)continue;let E=V0(R),F=_(I,X,n*1.42),z=jn(V*.06+3,Y*.06+11,3)-.5,H=rt>E-60?ee.SUBURB:rt<1250+500*z?ee.CBD:rt>2400&&jn(V*.05+31,Y*.05+17,3)>.64?ee.IND:rt<2900+900*z?ee.INNER:rt<Math.min(4900+1200*z,E-900)?ee.URBAN:ee.SUBURB;Je.n.blocks++,wt.push(V,Y);let nt=it[V+","+Y];if(nt){q(V,Y,I,X,nt[0],nt[1]),ie(I,X,.3,24,F);continue}let ht=jn(V*.11+71,Y*.11+5,2)>.72&&H!==ee.CBD&&rt<E-500;if(ht||r.chance(H===ee.CBD?.04:.05)){ae(I,X,ht),ie(I,X,H===ee.SUBURB?0:.2,18,F);continue}if(H===ee.CBD)tt(V,Y,I,X),ie(I,X,.45,22,F);else if(H===ee.INNER){if(r.chance(.12))at(V,Y,I,X);else if(r.chance(.06)){P(I,X,116,116);for(let $=0;$<70;$++)y(I-50+$%10*11,X-44+Math.floor($/10)*13,0)}else Z(V,Y,I,X,rt,F);ie(I,X,.4,15,F)}else H===ee.URBAN?(lt(V,Y,I,X,F),ie(I,X,.35,14,F)):H===ee.IND?(Ct(V,Y,I,X,F),ie(I,X,.1,0,F)):(Bt(V,Y,I,X,rt>E+400,F),ie(I,X,.06,20,F))}let te=ll(1024,1024,(V,Y,I)=>{let X=Y/150,rt=22*X,R=rt/2;V.fillStyle="#4a4d51",V.fillRect(0,0,Y,I);for(let E=0;E<9e3;E++){let F=Math.random()*50|0;V.fillStyle=`rgba(${F},${F},${F},0.12)`,V.fillRect(Math.random()*Y,Math.random()*I,2,2)}V.fillStyle="#7b7d80",V.fillRect(R,R,Y-rt,I-rt),V.fillStyle="#5b5e5c",V.fillRect(R+6*X,R+6*X,Y-rt-12*X,I-rt-12*X),V.strokeStyle="rgba(230,230,220,.8)",V.setLineDash([3*X,6*X]),V.lineWidth=2,V.beginPath();for(let E of[0,Y])V.moveTo(0,E),V.lineTo(Y,E),V.moveTo(E,0),V.lineTo(E,I);V.stroke(),V.setLineDash([]),V.fillStyle="rgba(235,235,228,.85)";for(let[E,F]of[[0,0],[Y,0],[0,I],[Y,I]])for(let z=-3;z<=3;z++)V.fillRect(E-R*.9,F+z*3*X-X*.7,R*1.8,X*1.4),V.fillRect(E+z*3*X-X*.7,F-R*.9,X*1.4,R*1.8)}),xt=[],zt=[],he=[],ut=new Map,pt=[],vt=(V,Y)=>{let I=(V+4096)*8192+(Y+4096),X=ut.get(I);if(X===void 0){X=xt.length/3,ut.set(I,X);let rt=(V-.5)*e,R=(Y-.5)*e;xt.push(rt,0,R),zt.push((rt-75)/e,(R-75)/e),pt.push(i+rt,9,t+R)}return X};for(let V=0;V<wt.length;V+=2){let Y=wt[V],I=wt[V+1],X=vt(Y,I),rt=vt(Y+1,I),R=vt(Y+1,I+1),E=vt(Y,I+1);he.push(X,E,R,X,R,rt)}let mt=new Pt;mt.setAttribute("position",new ct(xt,3)),mt.setAttribute("normal",new ct(new Float32Array(xt.length).map((V,Y)=>Y%3===1?1:0),3)),mt.setAttribute("uv",new ct(zt,2)),mt.setIndex(he),mt.computeBoundingSphere();let Mt=Be(new Ue({map:te,roughness:.9,metalness:0}),V=>{V.uniforms.uNight=Re.night,V.fragmentShader=V.fragmentShader.replace("#include <common>",`#include <common>
uniform float uNight;`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
{ vec2 pm = vMapUv * ${e.toFixed(1)}; float pool = 0.;
  for (int a = 0; a < 2; a++) { vec2 q = a == 0 ? pm : pm.yx; float across = q.y - floor(q.y / ${e.toFixed(1)} + .5) * ${e.toFixed(1)};
    float along = q.x - (floor((q.x - 15.) / 30. + .5) * 30. + 15.); float dk = abs(across) - 11.;
    pool += exp(-(along * along + dk * dk) / 55.); }
  pool *= mix(1., .45, smoothstep(4500., 6500., length(pm + 75.)));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .78, .5) * min(pool, 1.2) * uNight * .3; }`)},"plate"),Vt=new It(mt,Mt);Vt.position.set(i,nn.plate,t),Vt.receiveShadow=!0,Vt.name="city-plate",ge.add(Vt);{let V=[],Y=[],I=[],X=new Set;for(let rt=0;rt<wt.length;rt+=2){let R=wt[rt],E=wt[rt+1],F=i+R*e,z=t+E*e,H=jn(R*.07+40,E*.07-3,2)>.38,nt=H?[1.6,.78,.24]:[1.1,1.1,1.05];for(let[ht,$]of[[-1,"n"],[1,"s"],[-1,"w"],[1,"e"]]){let j=$==="n"||$==="s"?"h"+(E+(ht>0?1:0))+","+R:"v"+(R+(ht>0?1:0))+","+E;if(X.has(j))continue;X.add(j);let gt=Math.hypot(R,E)*e>5200;for(let Tt=-60;Tt<=60;Tt+=30)for(let _t of[-11,11]){if(gt&&_t>0)continue;let yt=$==="n"||$==="s",At=yt?F+Tt:F+ht*75+_t,Ft=yt?z+ht*75+_t:z+Tt;V.push(At,8.5,Ft),Y.push(...nt),I.push(.7)}}}Je.lights=hl("street-lamps",{pos:V,col:Y,size:I},{day:0,maxPx:14,minPx:1.2})}let Wt=new Map;for(let V=0;V<wt.length;V+=2){let Y=wt[V],I=wt[V+1];for(let[X,rt,R]of[["z"+I,Y,Y],["x"+Y,I,I]]){let E=Wt.get(X);E?(E[0]=Math.min(E[0],rt),E[1]=Math.max(E[1],R)):Wt.set(X,[rt,R])}}for(let[V,[Y,I]]of Wt){if(I-Y<3)continue;let X=+V.slice(1),rt=(Y-.5)*e,R=(I+.5)*e,E=V[0]==="z"?[[i+rt,t+(X-.5)*e],[i+R,t+(X-.5)*e]]:[[i+(X-.5)*e,t+rt],[i+(X-.5)*e,t+R]];Je.streets.push({pts:E,width:22,kind:"street",traffic:4.5,y:nn.plate+.02})}return Je.count=Je.n.buildings,Je}Je.night=i=>{dl.uNight.value=i};Je.hit=(i,t,e)=>{let n=Math.round((i-je.cx)/je.pitch),r=Math.round((e-je.cz)/je.pitch),s=Je.boxes.get(Je.key(n,r));if(!s)return!1;for(let o of s)if(!(t>o.h+.5)){if(o.r){if(Math.hypot(i-o.x,e-o.z)<o.r+1)return!0}else if(Math.abs(i-o.x)<o.w/2+1&&Math.abs(e-o.z)<o.d/2+1)return!0}return!1};var Si={boxes:[],stands:[],lights:null,pavedRects:[]},Co={runway:.16,taxi:.13,apron:.1},eu=30,tg=[-1570,-900,-300,300,900,1570],A1=[-700,-150,350],nu=[-900,-815,-730,-645,-560,-475,-390,-305],Io=-545,Q0=-330,eg=[];for(let i=ti.x0+60;i<ti.x1;i+=160)eg.push(i);function qT(){let i=document.createElement("canvas");i.width=960,i.height=360;let t=i.getContext("2d");t.fillStyle="#fff";let e='700 500px "Arial Narrow", "Helvetica Neue", Arial, sans-serif',n=(s,o)=>{t.save(),t.translate(o,356),t.scale(.43,1),t.font=e,t.textAlign="center",t.textBaseline="alphabetic",t.fillText(s,0,0),t.restore()};n("0",120),n("9",360),n("2",600),n("7",840);let r=new En(i);return r.colorSpace=dn,r.anisotropy=8,r.generateMipmaps=!0,r.minFilter=Nn,r}function YT(){let i=Yi(512,`vec4 bake(vec2 uv){
    float agg = fbmP(uv * 160., 160., 3), stain = fbmP(uv * 6., 6., 5), crack = worley2P(uv * 14., 14.).y - worley2P(uv * 14., 14.).x;
    float c = .92 + .16 * agg - .18 * smoothstep(.55, .8, stain) - .25 * (1. - smoothstep(.0, .015, crack)) * step(.6, fbmP(uv * 3. + 5., 3., 3));
    return vec4(c, stain, agg, 1.); }`),t=qT(),e=new Ue({roughness:.85,metalness:0});return e.name="pavement",Be(e,n=>{Object.assign(n.uniforms,{uDet:{value:i},uDesig:{value:t},uNight:Re.night}),n.vertexShader=n.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aP; attribute float aK; varying vec4 vP; varying float vK; varying vec2 vW;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vP = aP; vK = aK; vW = (modelMatrix * vec4(position, 1.)).xz;`),n.fragmentShader=n.fragmentShader.replace("#include <common>",`#include <common>
uniform sampler2D uDet, uDesig; uniform float uNight; varying vec4 vP; varying float vK; varying vec2 vW;
// exact box-filtered coverage of [lo,hi] over a pixel footprint of half-width w, and of a pulse train (period P, duty D)
float cov1(float x, float w, float lo, float hi) { return clamp((min(x + w, hi) - max(x - w, lo)) / (2. * w), 0., 1.); }
float Fp(float x, float P, float D) { return floor(x / P) * D + min(mod(x, P), D); }
float pulse(float x, float w, float P, float D) { return clamp((Fp(x + w, P, D) - Fp(x - w, P, D)) / (2. * w), 0., 1.); }
// runway markings seen from one threshold: se = distance from the threshold, te = offset to the pilot's right
float rwyEnd(float se, float te, float ws, float wt, float digit0) {
  float at = abs(te), m = 0.;
  m += cov1(se, ws, 6., 36.) * cov1(at, wt, 2.25, 22.05) * pulse(at - 2.25, wt, 3.6, 1.8);          // threshold piano keys
  m += cov1(se, ws, 400., 460.) * cov1(at, wt, 9., 19.);                                              // aiming point
  for (int k = 0; k < 5; k++) {                                                                       // touchdown zone
    float p = k == 0 ? 150. : k == 1 ? 300. : k == 2 ? 600. : k == 3 ? 750. : 900., n = k < 2 ? 3. : k < 4 ? 2. : 1.;
    m += cov1(se, ws, p, p + 22.5) * cov1(at, wt, 9., 9. + n * 3.3 - 1.5) * pulse(at - 9., wt, 3.3, 1.8);
  }
  if (se > 46. && se < 59. && at < 6.) {                                                             // designator, 9 m numerals
    vec2 uv = vec2(((te + 6.) / 12. + digit0) * .5, (se - 48.) / 9.);
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    m += textureGrad(uDesig, uv, dx, dy).r * step(0., uv.y) * step(uv.y, 1.);
  }
  return m;
}`).replace("#include <map_fragment>",`
vec3 pav; float pRough = .85, paint = 0.; vec3 paintCol = vec3(.62);
{
  vec4 d1 = texture2D(uDet, vW / 9.), d2 = texture2D(uDet, vW / 41. + .37);
  float det = d1.r * mix(1., d2.r, .6), stain = d2.g;
  float s = vP.x, t = vP.y, L = vP.z, W = vP.w;
  float ws = max(fwidth(s) * .5, .004), wt = max(fwidth(t) * .5, .004);
  int K = int(vK + .5);
  if (K == 0) {                         // runway
    bool shoulder = abs(t) > 22.5;
    pav = shoulder ? vec3(.085, .085, .082) : vec3(.07, .07, .072);
    float seA = s, seB = L - s;
    float m = s < L * .5 ? rwyEnd(seA, t, ws, wt, 0.) : rwyEnd(seB, -t, ws, wt, 1.);
    m += cov1(abs(t), wt, 21.6, 22.5) * cov1(s, ws, 0., L);                                           // edge lines
    m += cov1(t, wt, -.45, .45) * pulse(s - 69., ws, 50., 30.) * cov1(s, ws, 69., L - 69.);          // centreline
    paint = clamp(m, 0., 1.);
    // rubber deposits in the touchdown zones, polished wheel tracks
    float se = min(seA, seB), td = smoothstep(80., 200., se) * (1. - smoothstep(500., 1100., se)) * (1. - smoothstep(4., 10., abs(abs(t) - 3.)));
    pav *= 1. - .55 * td * smoothstep(.3, .7, d1.g + .2);
    pRough = shoulder ? .92 : .8 - .15 * td;
  } else if (K == 1) {                  // taxiway
    pav = vec3(.075, .074, .072);
    float m = cov1(t, wt, -.15, .15);
    m += cov1(abs(t), wt, 10.9, 11.05) + cov1(abs(t), wt, 11.2, 11.35);                              // edge lines
    // runway holding position (pattern A) on connectors: dashed lines on the runway side, solid on the taxiway side
    float hs = vP.z > 0. ? 60. : -1e4;
    m += (cov1(s, ws, hs - 1.5, hs - 1.2) + cov1(s, ws, hs - .9, hs - .6)) * pulse(t + 20., wt, 1.8, .9);
    m += cov1(s, ws, hs - .3, hs) + cov1(s, ws, hs + .3, hs + .6);
    paint = clamp(m, 0., 1.); paintCol = vec3(.78, .52, .04);
    pRough = .84;
  } else {                              // apron: concrete slabs with joints, taxilane and stand markings
    vec2 slabI = floor(vW / 5.); float slab = fract(sin(dot(slabI, vec2(12.9898, 78.233))) * 43758.5453);
    pav = vec3(.2, .197, .188) * (.9 + .14 * slab) * (.94 + .12 * d2.b);
    float nearStand = cov1(vW.y, 20., ${Io}., ${Io+70}.);
    pav *= 1. - .35 * nearStand * smoothstep(.45, .75, d1.g) ;                                       // oil and tyre stains on the stands
    float wx = max(fwidth(vW.x) * .5, .004), wz = max(fwidth(vW.y) * .5, .004);
    float joint = max(pulse(vW.x + .02, wx, 5., .04), pulse(vW.y + .02, wz, 5., .04));
    pav *= 1. - .35 * joint;
    float m = cov1(vW.y, wz, ${Q0-.25}, ${Q0+.25}) * cov1(vW.x, wx, ${ti.x0+30}., ${ti.x1-30}.);
    ${nu.map(r=>`m += cov1(vW.x, wx, ${r-.25}, ${r+.25}) * cov1(vW.y, wz, ${Io}., ${Q0}.) + cov1(abs(vW.x - (${r}.)), wx, 0., 3.) * cov1(vW.y, wz, ${Io-.5}, ${Io}.);`).join(`
    `)}
    paint = clamp(m, 0., 1.); paintCol = vec3(.78, .52, .04);
    pRough = .9;
  }
  pav *= det * (.95 + .1 * stain);
  diffuseColor.rgb = mix(pav, paintCol * (.9 + .1 * det), paint * .92);
  pRough = mix(pRough, .6, paint);
}`).replace("#include <roughnessmap_fragment>","float roughnessFactor = pRough;").replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
{ float pool = 0.;
  for (int k = 0; k < ${eg.length}; k++) { vec2 q = vW - vec2(${ti.x0+60}. + float(k) * 160., ${ti.z0+8}.); pool += exp(-dot(q, q) / 4000.); }
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .82, .6) * pool * uNight * .25; }`)},"pavement")}function $T(){let i=[],t=[],e=[],n=[],r=(l,c,h,u,f,d,p,v,g=!1,m=!1)=>{let w=f==="x"?h-l:u-c,M=f==="x"?u-c:h-l,_=Math.max(1,Math.ceil(w/40)),x=i.length/3;Si.pavedRects.push([l,c,h,u]);for(let b=0;b<=_;b++)for(let S=0;S<=2;S++){let y=b/_*w,T=(S/2-.5)*M,A=f==="x"?l+y:(l+h)/2+T,P=f==="x"?(c+u)/2+T:c+y;i.push(A,p,P);let N=g?v-y:v+y;t.push(d===0?N:Math.abs(N),f==="x"?P-(c+u)/2:A-(l+h)/2,d===1&&!m?-1:w,M),e.push(d)}for(let b=0;b<_;b++)for(let S=0;S<2;S++){let y=x+b*3+S,T=y+3;n.push(y,y+1,T,T,y+1,T+1)}},s=Qn;r(s.x0,-eu,s.x1,eu,"x",0,Co.runway,0),r(-1581.5,Rs-11.5,1581.5,Rs+11.5,"x",1,Co.taxi,0);for(let l of tg)r(l-11.5,Rs+11.5,l+11.5,-eu,"z",1,Co.taxi,-eu-(Rs+11.5),!0,!0);for(let l of A1)r(l-11.5,ti.z1,l+11.5,Rs-11.5,"z",1,Co.taxi,0);r(ti.x0,ti.z0,ti.x1,ti.z1,"x",2,Co.apron,0);let o=new Pt;o.setAttribute("position",new ct(i,3)),o.setAttribute("normal",new ct(new Float32Array(i.length).map((l,c)=>c%3===1?1:0),3)),o.setAttribute("aP",new ct(t,4)),o.setAttribute("aK",new ct(e,1)),o.setIndex(n),o.computeBoundingSphere();let a=new It(o,YT());a.receiveShadow=!0,a.name="airfield-pavement",ge.add(a)}function iu(i,t){for(let[e,n,r,s]of Si.pavedRects)if(i>=e&&i<=r&&t>=n&&t<=s)return!0;return!1}var ZT=new en("fuel tanks",new $e(.5,.5,1,32).translate(0,.5,0),Be(new Ue({color:15330284,roughness:.45,metalness:.3})),{cell:3e3});function KT(){let i=new di(9090),t=new ot(1,1,1),e=(a,l,c,h,u)=>{let f=De[u.fac],d=De[u.gf||u.fac],p=De[u.roof||"roof_light"],v=De[u.frontL||u.gf||u.fac],g=u.gH||0,m=u.par??1.2,w=u.y0||0,M=g+(u.floors||0)*f.storey+m,_=x=>{let b=f.tileW/4;return x/Math.max(1,Math.round(x/b))};return Le.big.add(a,w,l,0,c,M,h,u.tint||t,{aFac:[f.i,d.i,g,p.i],aFac2:[m,i.int(0,977),u.bayX||_(c),u.bayZ||_(h)],aFac3:[u.front||0,v.i]}),Si.boxes.push({x:a,z:l,w:c,d:h,h:w+M}),w+M},n=(a,l,c,h,u)=>{let f=De[h.fac],d=De[h.gf||h.fac],p=De[h.roof||"roof_dark"],v=h.gH||0,g=h.par??1.2,m=h.y0||0,w=v+h.floors*f.storey+g,M=c*Math.sin(Math.PI/u),_=M/Math.max(1,Math.round(M/(f.tileW/4)));return(u===8?Le.oct:Le.round).add(a,m,l,0,c,w,c,h.tint||t,{aFac:[f.i,d.i,v,p.i],aFac2:[g,i.int(0,977),_,_],aFac3:[0,d.i]}),Si.boxes.push({x:a,z:l,w:c,d:c,h:m+w}),m+w};e(-620,-617.5,660,55,{fac:"terminal",gf:"gf_lobby",gH:6,floors:3,par:1.4,front:1,roof:"roof_light"}),e(-620,-672,360,54,{fac:"cw_blue",gf:"gf_lobby",gH:6,floors:5,par:1.6,roof:"roof_light"});for(let a of nu)Le.plant.add(a-9,3.2,-569,0,3.4,3,42,new ot(.78,.8,.82)),Le.plant.add(a-9,0,-552,0,1.2,3.2,1.2,new ot(.35,.36,.38)),Si.stands.push({x:a,z:Io});e(-200,-650,34,22,{fac:"office_ribbon",gf:"gf_lobby",gH:6,floors:1,par:1});let r=n(-200,-640,10,{fac:"office_stone",floors:13,par:.3,roof:"roof_gravel",tint:new ot(.9,.9,.92)},20),s=n(-200,-640,17,{y0:r,fac:"cw_dark",floors:1,par:1.4,roof:"roof_dark"},8);Le.mast.add(-200,s,-640,0,.8,14,.8,t);for(let a of[170,290,410]){let l=e(a,-612,100,80,{fac:"ind_metal",gf:"ind_metal",gH:20,frontL:"gf_hangar",front:1,floors:1,par:0,roof:"roof_light",bayX:6,tint:new ot(.92,.95,1)});Le.gable.add(a,l,-612,Math.PI/2,81,100/2*Math.tan(9*Math.PI/180),101,new ot(.55,.58,.6),{aRf:[.5,0,0,0],aWall:[.42,.45,.48]})}for(let[a,l]of[[610,-610],[650,-610],[610,-655],[650,-655]])ZT.add(a,0,l,0,30,14,30,t),Si.boxes.push({x:a,z:l,w:30,d:30,h:14});Le.asphalt.add(-525,.08,-575,0,850,1,30,t),Le.asphalt.add(-540,.08,-715,0,840,1,30,t),Le.asphalt.add(-150,.08,-845,0,30,1,230,t),Le.asphalt.add(-570,.06,-838,0,740,1,185,t);let o=[15264492,12172737,1842979,9051416,2375283,12890746,15921908,5002588].map(a=>new ot(a));for(let a=0;a<12;a++)for(let l=0;l<140;l++)i.chance(.25)||gr.car.add(-930+l*5.2,.08,-752-a*15-a%2*1,a%2?Math.PI:0,1,1,1,i.pick(o));for(let a of nu)i.chance(.7)&&gr.truck.add(a+i.range(18,26),Co.apron,Io+i.range(10,40),Math.PI/2*(i.chance(.5)?1:-1),.55,.8,.45,new ot(1,.85,.2))}function JT(){let i=[],t=[],e=[],n=[],r=[],s=(d,p,v,g,m,w=0,M=-1)=>{i.push(d,p,v),t.push(g[0],g[1],g[2]),e.push(m),n.push(w),r.push(M)},o=[5,4.6,3.8],a=[5,3.4,.9],l=[.3,5,1.4],c=[5,.25,.15],h=[.35,.6,5],u=Qn,f=u.x1-u.x0;for(let d=0;d<=f+.1;d+=60)for(let p of[-1,1])s(u.x0+d,.45,p*23.5,d<600||d>f-600?a:o,1.1);for(let d=15;d<f;d+=15)s(u.x0+d,Co.runway+.05,0,o,.6);for(let d=-22;d<=22;d+=3)s(u.x0-1.5,.35,d,l,.9),s(u.x1+1.5,.35,d,l,.9),s(u.x0-3,.35,d,c,.7),s(u.x1+3,.35,d,c,.7);for(let[d,p]of[[u.x0,-1],[u.x1,1]])for(let v=1;v<=30;v++){let g=d+p*v*30,m=1+v*.08;for(let w=-2;w<=2;w++)s(g,m,w*1.05,o,1.2);if(s(g,m+.6,0,[9,9,10],2.2,0,30-v),v===10)for(let w=-15;w<=15;w+=1.5)Math.abs(w)>3&&s(g,m,w,o,1.2)}for(let[d,p]of[[u.x0+400,-1],[u.x1-400,1]])[3.5,3.17,2.83,2.5].forEach((v,g)=>s(d,.9,p*(37.5+g*9),o,1.6,v));for(let d=-1581.5;d<=1581.5;d+=45)for(let p of[-1,1])tg.some(v=>Math.abs(v-d)<14)||A1.some(v=>Math.abs(v-d)<14)||s(d,.35,Rs+p*12.3,h,.8);for(let d of tg)for(let p=Rs+20;p<-eu-4;p+=30)for(let v of[-1,1])s(d+v*12.3,.35,p,h,.8);for(let d of eg)s(d,28,ti.z0+8,[6,4.6,3],6);s(-200,76,-640,c,2.5),Si.lights=hl("airfield-lights",{pos:i,col:t,size:e,papi:n,seq:r})}function R1(){return $T(),KT(),JT(),Si}Si.hit=(i,t,e)=>{for(let n of Si.boxes)if(t<n.h+.5&&Math.abs(i-n.x)<n.w/2+1&&Math.abs(e-n.z)<n.d/2+1)return!0;return!1};var Jd=null;function C1(){if(Jd)return Jd;let i=Yi(512,`vec4 bake(vec2 uv){
    float e = 1. / 512.;
    float h0 = fbmP(uv * 8., 8., 5), hx = fbmP((uv + vec2(e, 0.)) * 8., 8., 5), hy = fbmP((uv + vec2(0., e)) * 8., 8., 5);
    vec3 n = normalize(vec3(-(hx - h0) * 60., -(hy - h0) * 60., 1.));
    return vec4(n * .5 + .5, h0); }`);i.anisotropy=4;let t=new Ue({color:new ot(.012,.03,.036),roughness:.05,metalness:0,envMapIntensity:1});return t.name="water",Jd=Be(t,e=>{Object.assign(e.uniforms,{uWaves:{value:i},uTime:Re.time}),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vWW;`).replace("#include <project_vertex>",`#include <project_vertex>
vWW = (modelMatrix * vec4(transformed, 1.)).xyz;`),e.fragmentShader=e.fragmentShader.replace("#include <common>",`#include <common>
uniform sampler2D uWaves; uniform float uTime; varying vec3 vWW;`).replace("#include <normal_fragment_maps>",`{
  vec2 p = vWW.xz;
  vec3 n1 = texture2D(uWaves, p / 61. + vec2(.013, .007) * uTime).xyz * 2. - 1.;
  vec3 n2 = texture2D(uWaves, p / 23. * mat2(.8, .6, -.6, .8) + vec2(-.011, .017) * uTime).xyz * 2. - 1.;
  vec3 n3 = texture2D(uWaves, p / 240. + vec2(.004, -.003) * uTime).xyz * 2. - 1.;
  float k = 1. - smoothstep(200., 3000., length(vWW - cameraPosition));
  vec2 slope = (n1.xy * .55 + n2.xy * .45) * .17 * k + n3.xy * .07;
  vec3 wn = normalize(vec3(slope.x, 1., -slope.y));
  normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
}`).replace("#include <roughnessmap_fragment>","float roughnessFactor = mix(.035, .12, smoothstep(2000., 12000., length(vWW - cameraPosition)));")},"water"),Jd}function jT(){for(let i of es){if(!i.shape)continue;let t=i.shape.length,e=16,n=[],r=[];n.push(0,0,0);for(let a=1;a<=e;a++)for(let l=0;l<t;l++){let c=a/e,[h,u]=i.shape[l];n.push((h-i.x)*c*1.02,0,(u-i.z)*c*1.02)}for(let a=0;a<t;a++)r.push(0,1+(a+1)%t,1+a);for(let a=1;a<e;a++)for(let l=0;l<t;l++){let c=1+(a-1)*t+l,h=1+(a-1)*t+(l+1)%t,u=c+t,f=h+t;r.push(c,h,u,h,f,u)}let s=new Pt;s.setAttribute("position",new ct(n,3)),s.setAttribute("normal",new ct(new Float32Array(n.length).map((a,l)=>l%3===1?1:0),3)),s.setIndex(r),s.computeBoundingSphere();let o=new It(s,C1());o.position.set(i.x,i.level+1,i.z),o.receiveShadow=!0,o.name="lake",ge.add(o)}}function QT(){let i=kn.path.map(([o,a])=>new L(o,0,a)),t=i.length-1,e=[],n=[];for(let o=0;o<=t;o++){let a=i[Math.max(0,o-1)],l=i[Math.min(t,o+1)],c=l.x-a.x,h=l.z-a.z,u=Math.hypot(c,h)||1,f=h/u,d=-c/u,p=Ie(i[o].x,i[o].z)+kn.level;for(let v of[1,.5,0,-.5,-1]){let g=i[o].x+f*kn.half*1.08*v,m=i[o].z+d*kn.half*1.08*v;e.push(g,Math.max(p,Ie(g,m)+.12),m)}if(o>0)for(let v=0;v<4;v++){let g=(o-1)*5+v,m=o*5+v;n.push(g,g+1,m,g+1,m+1,m)}}let r=new Pt;r.setAttribute("position",new ct(e,3)),r.setAttribute("normal",new ct(new Float32Array(e.length).map((o,a)=>a%3===1?1:0),3)),r.setIndex(n),r.computeBoundingSphere();let s=new It(r,C1());s.receiveShadow=!0,s.name="river",ge.add(s)}function I1(){jT(),QT()}var Ir=480,ng=9.5,t3=2800,e3=950,n3=800;function ig(i,t){let e=i.index?i.toNonIndexed():i,n=e.attributes.position,r=new Float32Array(n.count*3);for(let s=0;s<n.count;s++){let o=t(n.getX(s),n.getY(s),n.getZ(s));r[s*3]=o[0],r[s*3+1]=o[1],r[s*3+2]=o[2]}return e.setAttribute("color",new le(r,3)),e.computeVertexNormals(),e}function jd(i){let t=[],e=[],n=[];for(let s of i){let o=s.attributes.position,a=s.attributes.normal,l=s.attributes.color;for(let c=0;c<o.count;c++)t.push(o.getX(c),o.getY(c),o.getZ(c)),e.push(a.getX(c),a.getY(c),a.getZ(c)),n.push(l.getX(c),l.getY(c),l.getZ(c))}let r=new Pt;return r.setAttribute("position",new ct(t,3)),r.setAttribute("normal",new ct(e,3)),r.setAttribute("color",new ct(n,3)),r.computeBoundingSphere(),r}var L1=()=>[.07,.055,.04];function Qd(i,t,e,n,r,s=.85){let o=new $r(i,r).scale(1,s,1).translate(t,e,n).toNonIndexed(),a=o.attributes.position,l=new Float32Array(a.count*3),c=new Float32Array(a.count*3);for(let h=0;h<a.count;h++){let u=a.getX(h)-t,f=(a.getY(h)-e)/s,d=a.getZ(h)-n,p=Math.hypot(u,f,d)||1;c[h*3]=u/p,c[h*3+1]=f/p,c[h*3+2]=d/p;let v=.55+.45*Math.min(1,Math.max(0,f/i*.5+.6));l[h*3]=.075*v,l[h*3+1]=.12*v,l[h*3+2]=.04*v}return o.setAttribute("color",new le(l,3)),o.setAttribute("normal",new le(c,3)),o}function tp(i,t,e,n,r){let s=new hi(i,t,n,1,!0).translate(0,e,0);return ig(s,(o,a)=>{let l=r*(.6+.4*Math.min(1,Math.max(0,(a-2)/14)));return[.03*l,.062*l,.034*l]})}var rg={broadHi:jd([ig(new $e(.16,.26,3.6,5,1,!0).translate(0,1.8,0),L1),Qd(2.7,0,6.2,0,1),Qd(2,1.2,5,.7,0),Qd(1.9,-1,5.3,-.8,0)]),broadLo:jd([Qd(2.9,0,5.8,0,0,.95)]),conHi:jd([ig(new $e(.12,.24,4,5,1,!0).translate(0,2,0),L1),tp(2.7,7,5.4,7,1),tp(2.1,5.6,8.6,7,1.05),tp(1.3,4.4,11.6,6,1.1)]),conLo:jd([tp(2.6,12.5,7.2,5,1)])},i3=Be(new Ue({vertexColors:!0,roughness:.9,metalness:0,envMapIntensity:.6}),null,"vc"),P1=[[1,1,1],[1.15,1.1,.8],[.85,1,.9],[1.3,1.15,.75],[.9,.95,1.05],[1.05,.95,.7]].map(i=>new ot(...i)),ru=new Map,r3=(i,t)=>i*1e5+t;function s3(i,t){let e=i*Ir,n=t*Ir,r={broad:[],con:[]},s=Math.round(Ir/ng);for(let d=0;d<s;d++)for(let p=0;p<s;p++){let v=Math.imul(i,73856093)^Math.imul(t,19349663)^Math.imul(d*64+p+1,83492791),g=E0(v),m=E0(v+2654435769),w=e+(d+.15+g*.7)*ng,M=n+(p+.15+m*.7)*ng,_=Ao(w,M),x=null,b=.8+g*.55;if(_.forest>.5)x=m<.28?"con":"broad";else{let S=l1(w,M);S>0&&m<S*.95?(x="con",b=.75+g*.6):(_.surf===Ce.MEADOW&&g*m<.0035||_.surf!==Ce.WATER&&_.surf!==Ce.URBAN&&_.surf!==Ce.AIRFIELD&&g*m<6e-4)&&(ns(w,M,20)||(x=m<.08?"con":"broad",b=.9+g*.6))}x&&r[x].push(w,Ie(w,M)-.3,M,m*6.283,b,g*977%1)}let o={},a=new Gt,l=new _e,c=new bn,h=new L,u=new L,f=new ot;for(let d of["broad","con"]){let p=r[d],v=p.length/6;if(!v){o[d]=null;continue}let g=new ar(rg[d+"Lo"],i3,v);for(let m=0;m<v;m++){let w=m*6,M=p[w+4];g.setMatrixAt(m,a.compose(h.set(p[w],p[w+1],p[w+2]),l.setFromEuler(c.set(0,p[w+3],0)),u.set(M,M*(.9+p[w+5]*.3),M)));let _=P1[Math.floor(p[w+5]*P1.length)];g.setColorAt(m,f.copy(_).multiplyScalar(.9+p[w+5]*7.3%1*.2))}g.computeBoundingSphere(),g.matrixAutoUpdate=!1,g.name="trees",g.receiveShadow=!0,ge.add(g),o[d]=g}return o}var sg={tiles:0,trees:0};function ep(i,t=2){let e=we.detail[we.level],n=t3*e,r=Math.floor(i.x/Ir),s=Math.floor(i.z/Ir),o=Math.ceil(n/Ir)+1;Math.max(0,i.y-Ie(i.x,i.z))>3500&&(t=Math.min(t,1));let l=[];for(let u=r-o;u<=r+o;u++)for(let f=s-o;f<=s+o;f++){let d=Math.hypot(Math.max(0,Math.abs(i.x-(u+.5)*Ir)-Ir/2),Math.max(0,Math.abs(i.z-(f+.5)*Ir)-Ir/2));d<n+400&&l.push([d,u,f])}l.sort((u,f)=>u[0]-f[0]);let c=0,h=new Set;for(let[u,f,d]of l){let p=r3(f,d);h.add(p);let v=ru.get(p);if(!v){if(u>n||c>=t&&t>=0)continue;v=s3(f,d),ru.set(p,v),c++}let g=u<e3*e,m=u<n3*e;for(let w of["broad","con"]){let M=v[w];if(!M)continue;let _=g?rg[w+"Hi"]:rg[w+"Lo"];M.geometry!==_&&(M.geometry=_),M.castShadow=m}}for(let[u,f]of ru)if(!h.has(u)){for(let d of["broad","con"])f[d]&&(ge.remove(f[d]),f[d].dispose());ru.delete(u)}return sg.tiles=ru.size,c}var og=new en("silos",new $e(.5,.5,1,24).translate(0,.5,0),Be(new Ue({color:16777215,roughness:.4,metalness:.55})),{cell:2e3,dist:9e3}),D1=new en("silo caps",new hi(.5,1,24,1,!0).translate(0,.5,0),og.mat,{cell:2e3,dist:9e3}),Lr={houses:0,farms:0,boxes:[]};function N1(){let i=new di(5150),t=(c,h,u)=>new ot(c,h,u),e=[t(1,1,1),t(1,.96,.86),t(.98,.94,.74),t(.86,.87,.88),t(.92,.86,.76),t(.8,.76,.7),t(1,.9,.8)],n=[t(.44,.18,.11),t(.13,.13,.14),t(.26,.17,.12),t(.36,.15,.1),t(.32,.29,.25),t(.5,.22,.12)],r=[t(.55,.12,.08),t(.42,.1,.07),t(.7,.7,.68),t(.35,.3,.26),t(.5,.52,.5)],s=[15264492,12172737,1842979,9051416,2375283,12890746].map(c=>new ot(c)),o=(c,h)=>{let u=dl.uWall.value[De[c].i];return t(u.x*h.r,u.y*h.g,u.z*h.b)},a=(c,h,u,f,d,p)=>{let v=[Ie(c,h),Ie(c+f/2,h+f/2),Ie(c-f/2,h-f/2),Ie(c+f/2,h-f/2),Ie(c-f/2,h+f/2)],g=Math.min(...v)-.3,m=Math.max(...v)-g,w=De[p.fac||"house_siding"],M=De[p.gf||"gf_house_side"],_=De[p.frontL||"gf_house"],x=p.gH??3.1,b=x+(p.floors||0)*w.storey,S=p.tint||i.pick(e),y=P=>P/Math.max(1,Math.round(P/(w.tileW/4)));Le.small.add(c,g,h,u,f,b+m,d,S,{aFac:[w.i,M.i,x+m,De.roof_dark.i],aFac2:[0,i.int(0,977),y(f),y(d)],aFac3:[p.front??1,_.i]});let T=d/2*Math.tan((p.pitch||i.range(30,42))*wn),A=p.over??.45;return(p.hip?Le.hip:Le.gable).add(c,g+b+m,h,u,f+2*A,T,d+2*A,p.roof||i.pick(n),{aRf:[A,0,0,0],aWall:(p.wallC||o(w.name,S)).toArray()}),Lr.boxes.push({x:c,z:h,r:Math.max(f,d)/2,h:g+m+b+T}),g+m+b+T},l=(c,h,u)=>[c.x+Math.cos(c.ang)*h-Math.sin(c.ang)*u,c.z+Math.sin(c.ang)*h+Math.cos(c.ang)*u];for(let c of xe.villages){let h=c.len,u=c.side,f=-c.ang;{let[p,v]=l(c,18,24),g=a(p,v,f,28,13,{fac:"office_stone",gf:"office_stone",frontL:"office_stone",gH:0,floors:2,tint:t(.95,.92,.86),roof:t(.2,.2,.22),pitch:48,over:.3}),[m,w]=l(c,4,24),M=Ie(m,w);Le.small.add(m,M,w,f,6.5,22,6.5,t(.95,.92,.86),{aFac:[De.office_stone.i,De.office_stone.i,0,De.roof_dark.i],aFac2:[.6,1,3,3],aFac3:[0,De.office_stone.i]}),Le.mast.add(m,M+22,w,0,3.2,12,3.2,t(.35,.38,.36))}let d=[];for(let p=-h/2+14;p<h/2-10;p+=i.range(22,30))for(let v of[-1,1])(Math.abs(p-18)>26||v<0)&&d.push([p,v*i.range(14,19),v>0?Math.PI:0]);for(let p=-u+14;p<u-10;p+=i.range(24,32))if(Math.abs(p)>20)for(let v of[-1,1])d.push([v*i.range(13,18),p,v>0?-Math.PI/2:Math.PI/2,!0]);for(let[p,v,g,m]of d){if(i.chance(.12))continue;let[w,M]=l(c,p,v);if(ns(w,M,0))continue;let _=i.range(9,13),x=i.range(7.5,10);if(a(w,M,f+(m?0:g)+(m?g:0),_,x,{floors:i.chance(.45)?1:0,hip:i.chance(.25)}),Lr.houses++,i.chance(.5)){let[b,S]=l(c,p+i.range(-8,8),v*.62);gr.car.add(b,Ie(b,S)+.05,S,f+i.range(-.2,.2),1,1,1,i.pick(s))}for(let b=0;b<i.int(1,3);b++){let[S,y]=l(c,p+i.range(-12,12),v*i.range(1.5,2.3));xr(S,Ie(S,y),y,i.range(.8,1.3),i)}}}for(let c=0;c<900&&Lr.farms<170;c++){let h=i.range(0,Ni),u=Math.sqrt(i.f())*25500,f=cn.cx+Math.cos(h)*u,d=cn.cz+Math.sin(h)*u,p=Ao(f,d);if(p.forest>.3||p.surf===Ce.WATER||p.surf===Ce.URBAN||p.surf===Ce.AIRFIELD||ns(f,d,150)||xe.villages.some(y=>Math.hypot(y.x-f,y.z-d)<y.r+400))continue;let v=p.angle+(i.chance(.5)?0:Math.PI/2),g=Math.cos(-v),m=Math.sin(-v),w=(y,T)=>[f+g*y-m*T,d+m*y+g*T];a(...w(-18,-12),v,12,9,{floors:1});let M=i.pick(r),_=i.range(30,60),x=i.range(14,24),[b,S]=w(12,6);if(a(b,S,v,_,x,{fac:"ind_metal",gf:"ind_metal",frontL:"gf_dock",gH:i.range(5,7),floors:0,tint:M,wallC:M.clone().multiplyScalar(.55),roof:i.pick([t(.3,.3,.32),t(.45,.2,.12),t(.55,.55,.57)]),pitch:i.range(18,26),over:.6}),i.chance(.55)){let[y,T]=w(-2,22),A=Ie(y,T),P=i.range(12,20),N=i.range(5,7);og.add(y,A,T,0,N,P,N,t(.85,.86,.86)),D1.add(y,A+P,T,0,N,2.2,N,t(.6,.62,.62)),i.chance(.5)&&(og.add(y+N+1,A,T,0,N,P,N,t(.85,.86,.86)),D1.add(y+N+1,A+P,T,0,N,2.2,N,t(.6,.62,.62)))}for(let y=0;y<i.int(3,8);y++){let[T,A]=w(i.range(-40,40),i.chance(.5)?-32:32);xr(T,Ie(T,A),A,i.range(.9,1.4),i)}Lr.farms++}return Lr}Lr.hit=(i,t,e)=>{for(let n of Lr.boxes)if(t<n.h&&Math.hypot(i-n.x,e-n.z)<n.r+1)return!0;return!1};var wi=(i,t,e,n,r,s={})=>({text:i,x:t,y:e,h:n,color:r,...s}),gi=[{id:"kestrel",name:"Kestrel 330",role:"Aerobatic single-seater",like:"Extra 330LX class",dims:{L:7.12,span:7.5,H:2.62},fuse:{L:7,W:1.02,H:1.18,nose:.2,tail:.5,noseType:"prop",noseDrop:.04,tailDrop:.22,upsweep:.52,tailW:.1,exp:2.6},cg:.31,wing:{x0:.45,y0:-.22,z0:1.5,c0:1.95,span:3.75,cTip:1.02,sweep:4,dihedral:0,tc:.15,surfaces:[["aileron",.75,3.62,.68]]},htail:{x0:.08,y0:.14,z0:5.9,c0:.95,span:1.52,cTip:.58,sweep:10,tc:.1,surfaces:[["elevator",.1,1.48,.52]],mat:"accent"},vtail:{y0:.3,z0:5.72,c0:1.18,h:1.05,cTip:.62,sweep:30,rudder:.48},engines:[{type:"prop",x:0,y:-.02,z:.02,propZ:-.06,R:.97,blades:3,spinner:[.19,.42],spinnerMat:"accent"}],canopy:{z0:2,z1:3.75,w:.74,h:.44,y:.42,pilots:[3]},gear:{legs:[{x:.82,y:-.42,z:1.72,len:.55,r:.24,w:.13,spat:!0},{x:0,y:-.12,z:6.6,len:.22,r:.08,w:.05,tail:!0,steer:!0}]},livery:{base:"#f5f5f3",wing:"#f5f5f3",accent:"#c8102e",noseColor:"#c8102e",noseTo:1.35,swoosh:{x0:1.4,y0:-.28,x1:7.2,y1:.28,w:.2,color:"#c8102e"},cheat:[{y0:-.42,y1:-.36,color:"#1a1a1a",x0:1.35}],reg:wi("D-EKST",4.9,-.12,.26,"#1a1a1a"),fin:{color:"#c8102e",logo:"stripes",logoColor:"#f5f5f3"}},perf:{mass:870,S:10.7,power:235e3,engines:1,prop:!0,Vne:113,Vcruise:90,Vs:28,roll:400,pitch:1,gMax:10,clmax:1.45,cd0:.028,e:.78,ceiling:4900}},{id:"skylark",name:"Skylark 172",role:"Four-seat trainer",like:"Cessna 172 class",dims:{L:8.28,span:11,H:2.72},fuse:{L:8.2,W:1.12,H:1.42,nose:.2,tail:.55,noseType:"prop",noseDrop:.1,tailDrop:.2,upsweep:.6,tailW:.08,exp:2.9},cg:.32,wing:{x0:.55,y0:.74,z0:2.25,c0:1.63,kink:{x:2.6,c:1.63},span:5.5,cTip:1.12,sweep:0,dihedral:1.7,tc:.13,camber:.03,twist:[1.5,-1.5],surfaces:[["flap",.6,3.15,.72],["aileron",3.3,5.35,.72]]},struts:[{a:[.5,-.5,2.75],b:[2.9,.78,2.62],r:.035}],htail:{x0:.08,y0:.05,z0:7.2,c0:1.1,span:1.7,cTip:.72,sweep:6,tc:.1,surfaces:[["elevator",.1,1.65,.55]]},vtail:{y0:.42,z0:6.35,c0:1.6,h:1.42,cTip:.78,sweep:38,rudder:.6,dorsal:1.1},engines:[{type:"prop",x:0,y:-.05,z:.02,propZ:-.06,R:.95,blades:2,spinner:[.16,.34]}],windscreen:{z:2.25,y:.62,w:1,h:.36,d:.72},gear:{legs:[{x:0,y:-.42,z:.85,len:.55,r:.2,w:.13,steer:!0,spat:!0},{x:1.25,y:-.55,z:3.2,len:.55,r:.21,w:.14,spat:!0}]},livery:{base:"#f7f7f5",wing:"#f7f7f5",accent:"#f7f7f5",cheat:[{y0:-.16,y1:-.02,color:"#1d3b6e",x0:.2},{y0:-.25,y1:-.19,color:"#c9a227",x0:.2}],cabin:[{x:2.4,y:.2,poly:[[0,0],[1.05,0],[1.05,.4],[.2,.4]]},{x:3.55,y:.2,poly:[[0,0],[.75,0],[.62,.38],[0,.4]]}],reg:wi("N172SK",5.7,.06,.3,"#1d3b6e"),fin:{color:"#f7f7f5",logo:"stripes",logoColor:"#1d3b6e"}},perf:{mass:1100,S:16.2,power:134e3,engines:1,prop:!0,Vne:84,Vcruise:63,Vs:25,roll:90,pitch:.7,gMax:3.8,clmax:1.5,cd0:.031,e:.75,ceiling:4200}},{id:"bushmaster",name:"Bushmaster",role:"Bush utility aircraft",like:"DHC-2 Beaver class",dims:{L:9.24,span:14.63,H:2.74},fuse:{L:9.2,W:1.3,H:1.58,nose:.14,tail:.55,noseType:"radial",noseDrop:.02,tailDrop:.22,upsweep:.58,tailW:.08,exp:2.7},cg:.3,wing:{x0:.62,y0:.8,z0:2.35,c0:1.59,span:7.32,cTip:1.59,sweep:0,dihedral:1,tc:.15,camber:.035,surfaces:[["flap",.66,4.2,.74],["aileron",4.3,7.1,.72]]},struts:[{a:[.62,-.5,2.9],b:[3.2,.83,2.85],r:.045}],htail:{x0:.08,y0:.1,z0:8,c0:1.2,span:2.45,cTip:.9,sweep:5,tc:.1,surfaces:[["elevator",.1,2.4,.55]]},vtail:{y0:.48,z0:7.3,c0:1.6,h:1.3,cTip:1,sweep:26,rudder:.55},engines:[{type:"prop",x:0,y:0,z:.02,propZ:-.1,R:1.3,blades:2,spinner:[.22,.4]}],extras:[{type:"disc",r:.6,p:[0,0,.02],mat:"dark"},{type:"lathe",profile:[[.58,-.02],[.64,.02],[.66,.25]],p:[0,0,0],mat:"accent"}],windscreen:{z:1.75,y:.66,w:1.15,h:.34,d:.75},gear:{legs:[{x:1.3,y:-.55,z:2.2,len:.75,r:.33,w:.2},{x:0,y:-.18,z:8.75,len:.24,r:.1,w:.06,tail:!0,steer:!0}]},livery:{base:"#f0c419",wing:"#f0c419",accent:"#1b1b1b",nacelle:"#1b1b1b",cheat:[{y0:-.12,y1:.04,color:"#b3121b"},{y0:-.2,y1:-.14,color:"#1b1b1b"}],cabin:[{x:1.95,y:.18,poly:[[0,0],[1.25,0],[1.25,.42],[.25,.42]]},{x:3.3,y:.18,poly:[[0,0],[.9,0],[.9,.42],[0,.42]]}],reg:wi("C-FBMX",6,-.04,.34,"#1b1b1b"),fin:{color:"#f0c419",band:"#b3121b",bandFrom:.1,bandTo:.25}},perf:{mass:2100,S:23.2,power:336e3,engines:1,prop:!0,Vne:80,Vcruise:64,Vs:26,roll:70,pitch:.6,gMax:3.8,clmax:1.7,cd0:.038,e:.75,ceiling:5500}},{id:"falcon",name:"Falcon P-51",role:"Piston warbird",like:"P-51D Mustang class",dims:{L:9.83,span:11.28,H:4.08},fuse:{L:9.8,W:.95,H:1.45,nose:.3,tail:.45,noseType:"prop",noseDrop:.04,tailDrop:.18,upsweep:.5,tailW:.1,exp:2.4},cg:.35,wing:{x0:.45,y0:-.45,z0:2.95,c0:2.6,span:5.64,cTip:1.25,sweep:1,dihedral:5,tc:.15,camber:.02,twist:[1,-1],surfaces:[["flap",.5,3.4,.76],["aileron",3.5,5.45,.75]]},htail:{x0:.08,y0:.14,z0:8.35,c0:1.3,span:2.1,cTip:.72,sweep:10,tc:.1,surfaces:[["elevator",.1,2.05,.58]]},vtail:{y0:.4,z0:7.95,c0:1.55,h:1.35,cTip:.78,sweep:22,rudder:.6,dorsal:.9},engines:[{type:"prop",x:0,y:0,z:.02,propZ:-.12,R:1.7,blades:4,spinner:[.3,.8],spinnerMat:"accent"}],extras:[{type:"ellipsoid",s:[.38,.32,1.9],p:[0,-.78,5.5],mat:"metal"}],canopy:{z0:3.25,z1:5.1,w:.7,h:.46,y:.55,pilots:[4.2]},gear:{legs:[{x:1.8,y:-.5,z:2.95,len:1,r:.35,w:.17,retract:"in"},{x:0,y:-.28,z:8.55,len:.3,r:.12,w:.07,tail:!0,steer:!0,retract:"fwd"}]},livery:{base:"#c3c8ce",wing:"#c3c8ce",accent:"#f2c200",metal:!0,noseColor:"#f2c200",noseTo:.95,top:"#2a3a28",topLine:.75,cheat:[{y0:-.02,y1:.08,color:"#b3121b",x0:.95,x1:1.5}],reg:wi("N5551D",6.6,-.05,.3,"#1a1a1a"),fin:{color:"#c3c8ce",band:"#f2c200",bandFrom:.72,bandTo:1}},perf:{mass:4175,S:21.8,power:11e5,engines:1,prop:!0,Vne:225,Vcruise:160,Vs:44,roll:100,pitch:.85,gMax:8,clmax:1.5,cd0:.0163,e:.8,ceiling:12700}},{id:"lancer",name:"Lancer Twin",role:"Light piston twin",like:"Beechcraft Baron class",dims:{L:9.09,span:11.53,H:2.97},fuse:{L:9.1,W:1.22,H:1.36,nose:.25,tail:.5,noseType:"jet",noseDrop:.1,tailDrop:.18,upsweep:.58,tailW:.08,exp:2.6},cg:.38,wing:{x0:.55,y0:-.4,z0:3,c0:1.95,span:5.76,cTip:1,sweep:3,dihedral:6,tc:.15,camber:.02,twist:[1,-2],surfaces:[["flap",.6,1.3,.74],["flap",2.2,3.7,.74],["aileron",3.8,5.6,.74]]},htail:{x0:.08,y0:.1,z0:7.9,c0:1.1,span:2.1,cTip:.7,sweep:8,tc:.1,surfaces:[["elevator",.1,2.05,.55]]},vtail:{y0:.4,z0:7,c0:1.6,h:1.38,cTip:.78,sweep:36,rudder:.6,dorsal:1},engines:[{type:"prop",x:1.75,y:-.32,z:1.95,propZ:-.06,R:.97,blades:3,spinner:[.17,.36],nacelle:{profile:[[.17,0],[.28,.25],[.34,.8],[.35,1.5],[.29,2.7],[.12,3.5],[.02,3.62]]}}],windscreen:{z:2.45,y:.46,w:1.02,h:.34,d:.68},gear:{legs:[{x:0,y:-.42,z:1.15,len:.62,r:.2,w:.14,steer:!0,retract:"aft"},{x:1.75,y:-.58,z:3.95,len:.64,r:.26,w:.16,retract:"in"}]},livery:{base:"#f7f7f5",wing:"#f7f7f5",accent:"#f7f7f5",nacelle:"#f7f7f5",cheat:[{y0:-.14,y1:.02,color:"#6e1423"},{y0:-.22,y1:-.17,color:"#c9a227"}],cabin:[{x:2.55,y:.15,poly:[[0,0],[.9,0],[.9,.36],[.15,.36]]},{x:3.6,y:.15,poly:[[0,0],[.62,0],[.62,.36],[0,.36]]},{x:4.35,y:.15,poly:[[0,0],[.6,0],[.5,.36],[0,.36]]}],reg:wi("N58LT",6.3,-.05,.3,"#6e1423"),fin:{color:"#f7f7f5",logo:"stripes",logoColor:"#6e1423"}},perf:{mass:2400,S:18.5,power:224e3,engines:2,prop:!0,Vne:115,Vcruise:100,Vs:38,roll:80,pitch:.65,gMax:3.8,clmax:1.55,cd0:.026,e:.78,ceiling:6300}},{id:"zephyr",name:"Zephyr 18",role:"Sailplane with electric sustainer",like:"18 m class glider with FES",dims:{L:6.8,span:18,H:1.4},fuse:{L:6.8,W:.64,H:.82,nose:.3,tail:.6,noseType:"jet",noseDrop:.06,tailDrop:.28,upsweep:.5,tailW:.14,exp:2.1},cg:.33,wing:{x0:.3,y0:.12,z0:2.1,c0:.92,kink:{x:5.5,c:.68},span:8.9,cTip:.34,sweep:-.5,dihedral:3.5,tc:.14,camber:.045,twist:[0,-2],winglet:{h:.45,c:.2,sweep:30,cant:8,blend:.1},surfaces:[["flap",.35,5.4,.8],["aileron",5.5,8.7,.76]]},htail:{x0:.05,y0:1.36,z0:6.35,c0:.55,span:1.45,cTip:.34,sweep:6,tc:.1,surfaces:[["elevator",.08,1.4,.58]]},vtail:{y0:.18,z0:5.85,c0:1.02,h:1.2,cTip:.56,sweep:20,rudder:.66},engines:[{type:"prop",x:0,y:0,z:.02,propZ:-.04,R:.5,blades:2,spinner:[.1,.22]}],canopy:{z0:.72,z1:2.25,w:.6,h:.36,y:.24,pilots:[1.7],frameAt:.7},gear:{legs:[{x:0,y:-.3,z:1.05,len:.06,r:.1,w:.06,steer:!0},{x:0,y:-.3,z:2.3,len:.12,r:.19,w:.1,retract:"fwd"},{x:0,y:-.14,z:6.5,len:.1,r:.07,w:.05,tail:!0}]},livery:{base:"#f8f8f6",wing:"#f8f8f6",accent:"#f8f8f6",noseColor:"#d7263d",noseTo:.35,reg:wi("D-KZEP",3.9,-.02,.28,"#d7263d"),fin:{color:"#f8f8f6",band:"#d7263d",bandFrom:.55,bandTo:.8}},perf:{mass:525,S:10.5,power:22e3,engines:1,prop:!0,glider:!0,Vne:78,Vcruise:30,Vs:19,roll:35,pitch:.7,gMax:5.3,clmax:1.45,cd0:.0085,e:.92,ceiling:6e3}},{id:"heron",name:"Heron 72",role:"Regional turboprop",like:"ATR 72-600 class",dims:{L:27.17,span:27.05,H:7.65},fuse:{L:27.1,W:2.6,H:2.72,nose:.1,tail:.32,noseType:"jet",noseDrop:.12,tailDrop:.1,upsweep:.7,tailW:.12,exp:2.1},cg:.44,wing:{x0:1.2,y0:1.28,z0:11,c0:2.57,kink:{x:5.2,c:2.57},span:13.52,cTip:1.42,sweep:3,dihedral:2.5,tc:.15,camber:.025,twist:[2,-1],surfaces:[["flap",1.3,9.3,.72],["aileron",9.5,13.2,.74]]},htail:{x0:.1,y0:5.28,z0:25,c0:1.8,span:3.7,cTip:1.1,sweep:8,tc:.1,surfaces:[["elevator",.15,3.6,.62]]},vtail:{y0:1.2,z0:20.6,c0:4.4,h:4.1,cTip:2,sweep:38,rudder:.66,dorsal:3},engines:[{type:"turboprop",x:4.05,y:.45,z:8.9,propZ:-.1,R:1.96,blades:6,spinner:[.36,.95],dir:-1,nacelle:{profile:[[.36,0],[.55,.45],[.63,1.3],[.62,3.5],[.45,5.4],[.12,6.4],[.02,6.5]]}}],extras:[{type:"ellipsoid",s:[.62,.62,3.3],p:[1.25,-.9,12.8],mat:"wing",mirror:!0}],gear:{legs:[{x:0,y:-1.2,z:2.9,len:.78,r:.36,w:.22,n:2,steer:!0,retract:"fwd"},{x:2.05,y:-1,z:12.75,len:1,r:.45,w:.3,n:2,retract:"in"}]},livery:{base:"#f7f8fa",wing:"#e8ebee",accent:"#f7f8fa",nacelle:"#f7f8fa",belly:"#2b5d9e",bellyLine:-.85,cheat:[{y0:-.72,y1:-.62,color:"#7fb8e6"}],title:wi("TINY REGIONAL",9.5,.95,.5,"#2b5d9e"),windows:{y:.3,pitch:.76,w:.25,h:.36,from:5.3,to:20.3},doors:[{x:3.4,y:0,w:.72,h:1.72,win:!0},{x:21.2,y:0,w:.72,h:1.72}],cabin:[{x:1.25,y:.62,poly:[[0,0],[.62,.02],[.66,.36],[.18,.34]]},{x:1.95,y:.6,poly:[[0,.02],[.5,0],[.42,.34],[.05,.36]]}],reg:wi("F-HRON",22.5,-.35,.36,"#2b5d9e"),fin:{color:"#2b5d9e",logo:"ring",logoColor:"#f7f8fa"}},perf:{mass:21e3,S:61,power:2051e3,engines:2,prop:!0,Vne:145,Vcruise:140,Vs:47,roll:40,pitch:.45,gMax:2.5,clmax:1.75,cd0:.026,e:.8,ceiling:7600}},{id:"comet",name:"Comet 650",role:"Long-range business jet",like:"Gulfstream G650 class",dims:{L:30.41,span:30.36,H:7.82},fuse:{L:30.4,W:2.62,H:2.62,nose:.14,tail:.36,noseType:"jet",noseDrop:.12,tailDrop:.1,upsweep:.72,tailW:.1,exp:2.05},cg:.47,wing:{x0:1.25,y0:-.95,z0:11.4,c0:5.2,kink:{x:4.3,c:3.5},span:14.2,cTip:1.3,sweep:33,dihedral:4,tc:.12,camber:.02,twist:[2,-2],winglet:{h:1.7,c:.7,sweep:42,cant:14,blend:.35},surfaces:[["flap",1.3,9.6,.74],["aileron",9.8,13.8,.74]]},htail:{x0:.1,y0:5.65,z0:27.3,c0:2.2,span:5.3,cTip:1,sweep:32,tc:.1,surfaces:[["elevator",.15,5.2,.68]]},vtail:{y0:1.2,z0:22.8,c0:4.9,h:4.55,cTip:2.4,sweep:45,rudder:.7,dorsal:2},engines:[{type:"fan",x:2.55,y:.72,z:19.9,R:.86,len:4.2,side:1}],gear:{legs:[{x:0,y:-1.1,z:3.4,len:.9,r:.33,w:.2,n:2,steer:!0,retract:"fwd"},{x:2.1,y:-1.1,z:16.3,len:.85,r:.5,w:.28,n:2,retract:"in"}]},livery:{base:"#f6f6f4",wing:"#d9dcdf",accent:"#f6f6f4",nacelle:"#f6f6f4",belly:"#3b4148",bellyLine:-.5,cheat:[{y0:-.45,y1:-.4,color:"#b8963e"}],windows:{y:.3,pitch:1.12,w:.56,h:.72,from:7.2,to:17.3},doors:[{x:3.5,y:-.05,w:.9,h:1.85}],cabin:[{x:1.65,y:.62,poly:[[0,0],[.75,.02],[.78,.38],[.2,.36]]},{x:2.5,y:.6,poly:[[0,.02],[.6,0],[.5,.34],[.05,.38]]}],reg:wi("N650TF",24,-.1,.4,"#3b4148"),fin:{color:"#f6f6f4",logo:"chevron",logoColor:"#3b4148"}},perf:{mass:36e3,S:119.2,thrust:75200,engines:2,Vne:180,Vcruise:175,Vs:58,roll:45,pitch:.5,gMax:2.8,clmax:1.45,cd0:.019,e:.82,ceiling:15500}},{id:"atlas",name:"Atlas A3",role:"Narrow-body airliner",like:"Airbus A320neo class",dims:{L:37.57,span:35.8,H:11.76},fuse:{L:37.57,W:3.95,H:4.14,nose:.11,tail:.3,noseType:"jet",noseDrop:.12,tailDrop:.08,upsweep:.78,tailW:.1,exp:2.05},cg:.44,wing:{x0:1.9,y0:-1.25,z0:12.6,c0:6.1,kink:{x:6.3,c:3.9},span:17.05,cTip:1.5,sweep:27,dihedral:5.1,tc:.13,camber:.02,twist:[3,-1],winglet:{h:2.43,c:.75,sweep:38,cant:8,blend:.35},surfaces:[["flap",2,12,.74],["aileron",12.2,16.3,.77]]},htail:{x0:.8,y0:.95,z0:32,c0:3.8,span:6.2,cTip:1.4,sweep:32,dihedral:6,tc:.1,surfaces:[["elevator",.9,6.1,.7]]},vtail:{y0:1.6,z0:29.3,c0:5.9,h:5.9,cTip:2,sweep:40,rudder:.68,dorsal:2.5},engines:[{type:"fan",x:5.75,y:-2.35,z:10.2,R:1.18,len:4.3,pylon:{h:.55}}],extras:[{type:"ellipsoid",s:[1.95,.8,7.2],p:[0,-1.55,15.6],mat:"belly"}],gear:{legs:[{x:0,y:-1.55,z:5.1,len:2,r:.38,w:.26,n:2,steer:!0,retract:"fwd"},{x:3.8,y:-1.6,z:17.4,len:1.75,r:.6,w:.4,n:2,retract:"in"}]},livery:{base:"#f6f7f9",wing:"#d8dde2",accent:"#f6f7f9",nacelle:"#1f3f8f",belly:"#1f3f8f",bellyLine:-1.35,cheat:[{y0:-1.2,y1:-1.1,color:"#e2a62b"}],title:wi("TINY AIR",10.5,1.05,.95,"#1f3f8f",{spacing:6}),windows:{y:.28,pitch:.53,w:.23,h:.33,from:7.2,to:30.3,skip:[[14.6,15.3],[16.05,16.7]]},doors:[{x:5.4,y:-.05,w:.82,h:1.85,win:!0},{x:14.95,y:.05,w:.5,h:1},{x:16.4,y:.05,w:.5,h:1},{x:31.2,y:-.05,w:.82,h:1.85,win:!0}],cabin:[{x:1.95,y:.95,poly:[[0,0],[.8,.02],[.85,.42],[.22,.4]]},{x:2.85,y:.92,poly:[[0,.02],[.62,0],[.52,.4],[.06,.44]]}],reg:wi("D-ATLA",27.8,-.65,.42,"#1f3f8f"),fin:{color:"#1f3f8f",logo:"bird",logoColor:"#f6f7f9"}},perf:{mass:64e3,S:122.6,thrust:12e4,engines:2,Vne:180,Vcruise:175,Vs:64,roll:35,pitch:.42,gMax:2.5,clmax:1.5,cd0:.021,e:.82,ceiling:12e3}},{id:"titan",name:"Titan 744",role:"Wide-body jumbo jet",like:"Boeing 747-400 class",dims:{L:70.66,span:64.44,H:19.41},fuse:{L:70.6,W:6.5,H:7,nose:.09,tail:.28,noseType:"jet",noseDrop:.18,tailDrop:.08,upsweep:.75,tailW:.1,exp:2.05,hump:{from:.07,to:.36,h:1.55}},cg:.46,wing:{x0:3.1,y0:-2.3,z0:25.5,c0:14.8,kink:{x:11.5,c:9},span:29.6,cTip:3.9,sweep:37.5,dihedral:7,tc:.12,camber:.02,twist:[3,-2],winglet:{h:1.8,c:1.4,sweep:55,cant:25,blend:.3},surfaces:[["flap",3.2,21.5,.72],["aileron",22,28.5,.78]]},htail:{x0:1.2,y0:1.5,z0:60.5,c0:8.5,span:11,cTip:2.6,sweep:37,dihedral:7,tc:.1,surfaces:[["elevator",1.3,10.8,.7]]},vtail:{y0:3.2,z0:56.5,c0:11.5,h:10.2,cTip:3.3,sweep:46,rudder:.68,dorsal:4},engines:[{type:"fan",x:12,y:-3.2,z:27,R:1.4,len:5.8,pylon:{h:.6}},{type:"fan",x:21,y:-1.9,z:34,R:1.4,len:5.8,pylon:{h:.55}}],extras:[{type:"ellipsoid",s:[3.2,1.2,12.5],p:[0,-2.9,31],mat:"belly"}],gear:{legs:[{x:0,y:-2.6,z:7.6,len:2.3,r:.63,w:.45,n:2,steer:!0,retract:"fwd"},{x:1.9,y:-3,z:33.8,len:1.9,r:.63,w:.45,n:4,retract:"fwd"},{x:5.5,y:-2.6,z:31.8,len:2.4,r:.63,w:.45,n:4,retract:"in"}]},livery:{base:"#f7f8fa",wing:"#d6dbe0",accent:"#f7f8fa",nacelle:"#f7f8fa",belly:"#c9ced4",bellyLine:-1.8,cheat:[{y0:.95,y1:1.2,color:"#1f3f8f"},{y0:.8,y1:.88,color:"#e2a62b"}],title:wi("TINY AIR",22,2.2,1.5,"#1f3f8f",{spacing:8}),windows:{y:.3,pitch:.51,w:.26,h:.38,from:8.5,to:60.5,skip:[[11.8,12.8],[22.5,23.6],[36.8,37.9],[50.2,51.3]]},doors:[{x:6.4,y:0,w:1.07,h:1.93,win:!0},{x:12.3,y:0,w:1.07,h:1.93},{x:23,y:0,w:1.07,h:1.93},{x:37.3,y:0,w:1.07,h:1.93},{x:50.7,y:0,w:1.07,h:1.93,win:!0}],cabin:[{x:3.2,y:3.1,poly:[[0,0],[1,.02],[1.05,.5],[.3,.48]]},{x:4.3,y:3.06,poly:[[0,.02],[.8,0],[.7,.5],[.08,.52]]}],upper:!0,reg:wi("N744TA",63,-1.2,.8,"#1f3f8f"),fin:{color:"#1f3f8f",logo:"bird",logoColor:"#f7f8fa",band:"#e2a62b",bandFrom:0,bandTo:.06}},perf:{mass:29e4,S:541,thrust:252e3,engines:4,Vne:188,Vcruise:185,Vs:72,roll:25,pitch:.38,gMax:2.5,clmax:1.55,cd0:.019,e:.82,ceiling:13700}},{id:"vector",name:"Vector Delta",role:"Canard-delta fighter",like:"Eurofighter Typhoon class",dims:{L:15.96,span:10.95,H:5.28},fuse:{L:15.9,W:1.9,H:1.72,nose:.32,tail:.1,noseType:"pointed",noseDrop:0,tailDrop:.08,upsweep:.25,tailW:.8,exp:2.7},cg:.6,wing:{x0:.9,y0:-.38,z0:7.3,c0:6.9,span:5.47,cTip:1.1,sweep:53,dihedral:-2,tc:.05,surfaces:[["aileron",1.1,3.1,.8],["aileron",3.2,5.2,.78]]},canard:{x0:.8,y0:.05,z0:3.4,c0:1.7,span:2.05,cTip:.55,sweep:50,dihedral:0,tc:.05},vtail:{y0:.72,z0:11.4,c0:4,h:2.75,cTip:.9,sweep:52,rudder:.74,tc:.06},engines:[{type:"jet",x:.52,y:-.22,z:15.3,R:.46,flame:5}],extras:[{type:"box",s:[1.25,.6,2.4],p:[0,-.92,6.2],mat:"dark"},{type:"box",s:[1.4,.7,5.5],p:[0,-.62,10.8],mat:"accent"}],canopy:{z0:2.05,z1:4.95,w:.86,h:.55,y:.62,pilots:[3.7],frameAt:.25},gear:{legs:[{x:0,y:-.75,z:3.1,len:1.1,r:.3,w:.2,steer:!0,retract:"fwd"},{x:1.3,y:-.72,z:9.8,len:1.2,r:.38,w:.22,retract:"in"}]},livery:{base:"#8b939a",wing:"#858d94",accent:"#8b939a",belly:"#a2a9af",bellyLine:-.2,reg:wi("31+07",11,0,.34,"#5a6268"),fin:{color:"#858d94",logo:"chevron",logoColor:"#6a7278"}},perf:{mass:16e3,S:51.2,thrust:9e4,engines:2,Vne:400,Vcruise:250,Vs:55,roll:250,pitch:1.2,gMax:9,clmax:1.6,cd0:.02,e:.7,ceiling:16700,afterburner:!0}}];var Lo=class{constructor(){this.p=[],this.uv=[],this.i=[]}get n(){return this.p.length/3}v(t,e,n,r=0,s=0){return this.p.push(t,e,n),this.uv.push(r,s),this.n-1}vv(t,e=0,n=0){return this.v(t.x,t.y,t.z,e,n)}tri(t,e,n){this.i.push(t,e,n)}quad(t,e,n,r){this.i.push(t,e,n,t,n,r)}geometry(){let t=new Pt;return t.setAttribute("position",new ct(this.p,3)),t.setAttribute("uv",new ct(this.uv,2)),t.setIndex(this.i),t.computeVertexNormals(),t.computeBoundingSphere(),t}};function F1(i){let t=i.index.array;for(let e=0;e<t.length;e+=3){let n=t[e+1];t[e+1]=t[e+2],t[e+2]=n}return i.index.needsUpdate=!0,i.computeVertexNormals(),i}function U1(i){let t=i.attributes.position,e=i.attributes.normal,n=0,r=0,s=0;for(let a=0;a<t.count;a++)n+=t.getX(a),r+=t.getY(a),s+=t.getZ(a);n/=t.count,r/=t.count,s/=t.count;let o=0;for(let a=0;a<t.count;a++)o+=(t.getX(a)-n)*e.getX(a)+(t.getY(a)-r)*e.getY(a)+(t.getZ(a)-s)*e.getZ(a);return o<0?F1(i):i}function lg(i){let t=i.clone();return t.scale(-1,1,1),F1(t)}function o3(i,t=0,e=.4,n=16){let r=[],s=[];for(let o=0;o<=n;o++){let a=.5*(1-Math.cos(Math.PI*o/n)),l=5*i*(.2969*Math.sqrt(a)-.126*a-.3516*a*a+.2843*a**3-.1036*a**4)+.0015*a,c=0,h=0;t>0&&(a<e?(c=t/(e*e)*(2*e*a-a*a),h=2*t/(e*e)*(e-a)):(c=t/(1-e)**2*(1-2*e+2*e*a-a*a),h=2*t/(1-e)**2*(e-a)));let u=Math.atan(h);r.push([a-l*Math.sin(u),c+l*Math.cos(u)]),s.push([a+l*Math.sin(u),c-l*Math.cos(u)])}return{up:r,lo:s}}var np=(i,t)=>{for(let e=1;e<i.length;e++)if(i[e][0]>=t){let n=i[e-1],r=i[e],s=(t-n[0])/(r[0]-n[0]||1);return[t,n[1]+(r[1]-n[1])*s]}return i[i.length-1]};function a3(i){let{up:t,lo:e}=i;return[[...t.slice().reverse(),...e.slice(1)],[e[e.length-1],t[t.length-1]]]}function l3(i,t){let e=[...i.up.filter(r=>r[0]<t),np(i.up,t)],n=[...i.lo.filter(r=>r[0]<t),np(i.lo,t)];return[[...e.slice().reverse(),...n.slice(1)],[n[n.length-1],e[e.length-1]]]}function c3(i,t,e=.012){let n=[np(i.up,t+e),...i.up.filter(u=>u[0]>t+e)],r=[np(i.lo,t+e),...i.lo.filter(u=>u[0]>t+e)],s=n[0],o=r[0],a=t+e,l=(s[1]+o[1])/2,c=(s[1]-o[1])/2,h=[];for(let u=1;u<6;u++){let f=Math.PI/2+Math.PI*u/6;h.push([a+Math.cos(f)*c*.9,l+Math.sin(f)*c])}return[[...n.slice().reverse(),...h,...r],[r[r.length-1],n[n.length-1]]]}function ag(i,t,e,n=!0){let r=c=>{let h=c.S.clone().normalize(),u=c.C.clone().normalize(),f=new L().crossVectors(u,h).normalize(),d=u.clone().multiplyScalar(Math.cos(c.tw)).addScaledVector(f,-Math.sin(c.tw)),p=f.clone().multiplyScalar(Math.cos(c.tw)).addScaledVector(u,Math.sin(c.tw)),v=c.P.clone().addScaledVector(u,.25*c.c).addScaledVector(d,-.25*c.c);return(g,m)=>v.clone().addScaledVector(d,g*c.c).addScaledVector(p,m*c.c)},s=t.map(r),o=0,a=[0];for(let c=1;c<t.length;c++)o+=t[c].P.distanceTo(t[c-1].P),a.push(o);for(let c of e){let h=t.map((u,f)=>c.map(([d,p])=>i.vv(s[f](d,p),d*u.c/4,a[f]/4)));for(let u=0;u<t.length-1;u++)for(let f=0;f<c.length-1;f++)i.quad(h[u][f],h[u+1][f],h[u+1][f+1],h[u][f+1])}if(!n)return;let l=[];for(let c of e)for(let h=0;h<c.length-1;h++)l.push(c[h]);for(let[c,h]of[[0,-1],[t.length-1,1]]){let u=t[c],f=l.map(([g,m])=>s[c](g,m)),d=f.reduce((g,m)=>g.add(m),new L).multiplyScalar(1/f.length),p=i.vv(d),v=f.map(g=>i.vv(g));for(let g=0;g<v.length;g++){let m=v[g],w=v[(g+1)%v.length];h>0?i.tri(p,w,m):i.tri(p,m,w)}}}function su({sections:i,tc:t=.12,camber:e=0,C:n=new L(0,0,1),surfaces:r=[],K:s=14}){let o=o3(t,e,.4,s),a=[0];for(let v=1;v<i.length;v++)a.push(a[v-1]+i[v].P.distanceTo(i[v-1].P));let l=a[a.length-1],c=v=>{let g=v*l,m=1;for(;m<i.length-1&&a[m]<g;)m++;let w=i[m-1],M=i[m],_=(g-a[m-1])/(a[m]-a[m-1]||1);return{P:w.P.clone().lerp(M.P,_),c:w.c+(M.c-w.c)*_,tw:((w.tw||0)+((M.tw||0)-(w.tw||0))*_)*Math.PI/180,k:m,t:_}},h=v=>{let m=c(Math.max(0,v-.002)).P;return c(Math.min(1,v+.002)).P.sub(m).normalize()},u=new Set(a.map(v=>v/l));for(let v of r)u.add(v.from),u.add(v.to);let f=[...u].sort((v,g)=>v-g),d=new Lo,p=[];for(let v=0;v<f.length-1;v++){let g=f[v],m=f[v+1];if(m-g<1e-4)continue;let w=Math.max(1,Math.ceil((m-g)*l/3)),M=[];for(let S=0;S<=w;S++){let y=g+(m-g)*S/w,T=c(y);M.push({P:T.P,c:T.c,tw:T.tw,S:h(y),C:n})}let _=r.find(S=>S.from<=g+1e-6&&S.to>=m-1e-6);if(!_){ag(d,M,a3(o));continue}ag(d,M,l3(o,_.frac));let x=new Lo;ag(x,M,c3(o,_.frac));let b=S=>{let y=c(S);return y.P.clone().addScaledVector(n,y.c*(_.frac+.012))};p.push({name:_.name,mb:x,hinge0:b(g),hinge1:b(m)})}return{fixed:d,moving:p,sample:c}}function gl(i,t){let{W:e,H:n}=i,r=e/2,s=n/2,o=-n/2;if(t<i.nose){let a=t/i.nose,l=i.noseType==="radial"?.82+.18*Math.sqrt(a):i.noseType==="pointed"?Math.pow(1-Math.pow(1-a,1.7),.85):i.noseType==="prop"?Math.pow(1-Math.pow(1-a,2.2),.42)*.82+.18*a:Math.pow(1-Math.pow(1-a,2.1),.52),c=-(i.noseDrop||0)*n*Math.pow(1-a,2);r=e/2*l,s=c+n/2*l,o=c-n/2*l*(i.noseType==="pointed"?.9:1)}else if(t>1-i.tail){let a=(t-(1-i.tail))/i.tail;r=e/2*(1-(1-(i.tailW??.1))*Math.pow(a,1.25)),s=n/2-n*(i.tailDrop??.1)*Math.pow(a,1.5),o=-n/2+n*(i.upsweep??.75)*Math.pow(a,1.05)}if(i.hump&&t<i.hump.to){let a=Math.min(1,t/(i.hump.from||.06)),l=Math.min(1,(i.hump.to-t)/.12);s+=i.hump.h*Math.sqrt(Math.max(0,a))*(l*l*(3-2*l))}if(i.canopy&&t>i.canopy.from&&t<i.canopy.to){let a=(t-i.canopy.from)/(i.canopy.to-i.canopy.from);s+=i.canopy.h*Math.sin(Math.PI*Math.pow(a,.8))}return{hw:r,top:s,bot:o}}function B1(i,t=36,e=64){let n=new Lo,r=i.exp||2.2,s=[];for(let c=0;c<=e;c++){let h=c/e;s.push(h<.5?.5*Math.pow(2*h,1.6):1-.5*Math.pow(2*(1-h),1.35))}let o=s.map(c=>{let{hw:h,top:u,bot:f}=gl(i,c),d=(u+f)/2,p=(u-f)/2,v=[];for(let g=0;g<=t;g++){let m=g/t*Math.PI*2,w=Math.sin(m),M=Math.cos(m),_=h*Math.sign(w)*Math.pow(Math.abs(w),2/r),x=d+p*Math.sign(M)*Math.pow(Math.abs(M),2/r);v.push(n.v(_,x,c*i.L,c,g/t))}return v});for(let c=0;c<e;c++)for(let h=0;h<t;h++)n.quad(o[c][h],o[c+1][h],o[c+1][h+1],o[c][h+1]);let a=gl(i,1),l=n.v(0,(a.top+a.bot)/2,i.L+.02,1,.5);for(let c=0;c<t;c++)n.tri(o[e][c],l,o[e][c+1]);return U1(n.geometry())}function Pr(i,t=32){let e=new ys(i.map(([n,r])=>new et(Math.max(n,1e-4),r)),t);return e.rotateX(Math.PI/2),e}function O1(i,t){let e=t/2,n=i*.62,r=[[n,-e*.8],[i*.9,-e],[i*.985,-e*.8],[i,-e*.3],[i,e*.3],[i*.985,e*.8],[i*.9,e],[n,e*.8]],s=new ys(r.map(([a,l])=>new et(a,l)),20);s.rotateZ(Math.PI/2);let o=new $e(n,n,t*.78,16);return o.rotateZ(Math.PI/2),{tyre:s,hub:o}}var h3=2048,u3=1024;function f3(i){let t=i.W/2,e=i.H/2;return Math.PI*(3*(t+e)-Math.sqrt((3*t+e)*(t+3*e)))}function z1(i,t=1){let e=i.fuse,n=e.L,r=f3(e),s=Math.round(h3*t),o=Math.round(u3*t),a=s/n,l=o/r,c=document.createElement("canvas"),h=document.createElement("canvas");c.width=h.width=s,c.height=h.height=o;let u=c.getContext("2d"),f=h.getContext("2d"),d=i.livery,p=[["R",(S,y)=>[S*a,(.25-y/r)*o]],["L",(S,y)=>[S*a,(.75+y/r)*o]]],v=(S,y,T,A=.35,P=0,N=n)=>{for(let[,U]of p){let[D,O]=U(P,y),[q,W]=U(N,S),tt=Math.min(O,W),Z=Math.abs(W-O);u.fillStyle=T,u.fillRect(D,tt,q-D,Z),f.fillStyle=`rgb(0,${Math.round(A*255)},0)`,f.fillRect(D,tt,q-D,Z)}},g=(S,y,T,A)=>{for(let P of[u,f])P.save(),S==="L"?P.setTransform(a,0,0,-l,y*a,(.75+T/r)*o):P.setTransform(-a,0,0,l,y*a,(.25-T/r)*o),A(P,P===f),P.restore()},m=(S,y,T)=>{g("L",S,y,T),g("R",S,y,T)},w=S=>`rgb(0,${Math.round(S*255)},0)`;u.fillStyle=d.base,u.fillRect(0,0,s,o),f.fillStyle=w(d.rough??.32),f.fillRect(0,0,s,o),d.top&&v(d.topLine??.9,r/4,d.top),d.belly&&v(-r/4,d.bellyLine??-.3,d.belly,.4);for(let S of d.cheat||[])v(S.y0,S.y1,S.color,.3,S.x0??0,S.x1??n);if(d.swoosh&&m(0,0,(S,y)=>{let T=d.swoosh;S.fillStyle=y?w(.3):T.color,S.beginPath(),[[T.x0,-T.y0],[T.x1,-T.y1],[n+.5,-T.y1-T.w],[T.x0+4,-T.y0-T.w*.2]].forEach(([P,N],U)=>{let D=S.getTransform().a<0?-P:P;U?S.lineTo(D,N):S.moveTo(D,N)}),S.closePath(),S.fill()}),d.noseColor&&v(-r/4,r/4,d.noseColor,.3,0,d.noseTo||1.2),d.windows){let S=d.windows;for(let y=S.from;y<=S.to;y+=S.pitch)(S.skip||[]).some(([T,A])=>y>T&&y<A)||m(y,S.y,(T,A)=>{let P=S.w,N=S.h,U=Math.min(P,N)*.45;T.fillStyle=A?w(.6):"rgba(40,44,50,0.55)",T.beginPath(),T.roundRect(-P/2-.03,-N/2-.03,P+.06,N+.06,U+.03),T.fill(),T.fillStyle=A?w(.05):S.color||"#1a2029",T.beginPath(),T.roundRect(-P/2,-N/2,P,N,U),T.fill()})}if(d.upper)for(let S=9.2;S<=21.5;S+=.51)m(S,Math.min(r/4-.9,3),(y,T)=>{y.fillStyle=T?w(.05):"#1a2029",y.beginPath(),y.roundRect(-.13,-.19,.26,.38,.1),y.fill()});for(let S of d.doors||[])m(S.x,S.y,(y,T)=>{y.strokeStyle=T?w(.6):"rgba(60,64,70,0.75)",y.lineWidth=.03,y.beginPath(),y.roundRect(-S.w/2,-S.h/2,S.w,S.h,.15),y.stroke(),S.win&&(y.fillStyle=T?w(.05):"#1a2029",y.beginPath(),y.roundRect(-.12,-S.h/2+.35,.24,.32,.1),y.fill())});for(let S of d.cabin||[])m(S.x,S.y,(y,T)=>{y.fillStyle=T?w(.04):S.color||"#141a22",y.beginPath(),S.poly.forEach(([P,N],U)=>{let D=y.getTransform().a<0?-P:P;U?y.lineTo(D,-N):y.moveTo(D,-N)}),y.closePath(),y.fill(),S.frame&&(y.strokeStyle=T?w(.4):S.frame,y.lineWidth=.05,y.stroke())});let M=(S,y,T,A,P,N=800,U='"Helvetica Neue", Arial, sans-serif',D=0)=>m(y,T,(O,q)=>{let W=A/72;O.scale(W,W),O.font=`${N} 100px ${U}`,O.textAlign="center",O.textBaseline="middle","letterSpacing"in O&&(O.letterSpacing=D+"px"),O.fillStyle=q?w(.28):P,O.fillText(S,0,0)});d.title&&M(d.title.text,d.title.x,d.title.y,d.title.h,d.title.color,d.title.weight||800,d.title.font,d.title.spacing||0),d.reg&&M(d.reg.text,d.reg.x,d.reg.y,d.reg.h,d.reg.color,600),u.globalAlpha=.07,u.strokeStyle="#000",u.lineWidth=1;for(let S=1.5;S<n-1;S+=d.frame||.53*4)u.beginPath(),u.moveTo(S*a,0),u.lineTo(S*a,o),u.stroke();u.globalAlpha=1;let _=u.createLinearGradient(0,.45*o,0,.55*o);_.addColorStop(0,"rgba(0,0,0,0)"),_.addColorStop(.5,"rgba(30,30,30,0.07)"),_.addColorStop(1,"rgba(0,0,0,0)"),u.fillStyle=_,u.fillRect(0,.4*o,s,.2*o);let x=new En(c);x.colorSpace=Pe,x.flipY=!1,x.anisotropy=zn,x.wrapT=_n;let b=new En(h);return b.flipY=!1,b.anisotropy=zn,b.wrapT=_n,{map:x,rmap:b}}function k1(i){let t=document.createElement("canvas");t.width=512,t.height=512;let e=t.getContext("2d"),n=i.livery,r=n.fin||{};if(e.fillStyle=r.color||n.base,e.fillRect(0,0,512,512),r.band&&(e.fillStyle=r.band,e.fillRect(0,512*(1-r.bandTo),512,512*(r.bandTo-r.bandFrom))),r.logo==="bird"&&(e.save(),e.translate(250,250),e.fillStyle=r.logoColor,e.beginPath(),e.moveTo(-120,40),e.quadraticCurveTo(-20,-40,110,-110),e.quadraticCurveTo(40,-10,60,70),e.quadraticCurveTo(0,20,-120,40),e.fill(),e.beginPath(),e.arc(80,60,24,0,Math.PI*2),e.fill(),e.restore()),r.logo==="ring"&&(e.strokeStyle=r.logoColor,e.lineWidth=34,e.beginPath(),e.arc(256,250,110,0,Math.PI*2),e.stroke(),e.fillStyle=r.logoColor,e.beginPath(),e.arc(256,250,46,0,Math.PI*2),e.fill()),r.logo==="stripes"){e.fillStyle=r.logoColor;for(let o=0;o<3;o++)e.save(),e.translate(0,180+o*70),e.rotate(-.35),e.fillRect(-100,0,800,34),e.restore()}r.logo==="chevron"&&(e.fillStyle=r.logoColor,e.beginPath(),e.moveTo(80,420),e.lineTo(256,140),e.lineTo(432,420),e.lineTo(360,420),e.lineTo(256,250),e.lineTo(152,420),e.closePath(),e.fill());let s=new En(t);return s.colorSpace=Pe,s.anisotropy=zn,s}var qe=(i,t,e)=>new L(i,t,e),Ls=Math.PI/180,oe={};function d3(){if(oe.metal)return oe;let i=(s,o)=>Be(new hr(s),null,o);oe.metal=i({color:12764875,metalness:1,roughness:.28},"ac-metal"),oe.darkMetal=i({color:3816770,metalness:.9,roughness:.45},"ac-dmetal"),oe.tyre=i({color:1381655,roughness:.85,metalness:0},"ac-tyre"),oe.strut=i({color:14277855,metalness:.85,roughness:.25},"ac-strut"),oe.gearBay=i({color:9146518,metalness:.3,roughness:.6},"ac-bay"),oe.black=i({color:789775,roughness:.5,metalness:.2},"ac-black"),oe.glass=Be(new hr({color:1779763,metalness:0,roughness:.03,transparent:!0,opacity:.42,depthWrite:!1,envMapIntensity:1.6,clearcoat:1,clearcoatRoughness:.02}),null,"ac-glass"),oe.pilot=i({color:2764081,roughness:.7},"ac-pilot");let t=document.createElement("canvas");t.width=t.height=256;{let s=t.getContext("2d");s.fillStyle="#1b1d20",s.fillRect(0,0,256,256),s.translate(128,128);for(let o=0;o<22;o++)s.rotate(Math.PI*2/22),s.fillStyle="#5b6068",s.beginPath(),s.moveTo(10,-2),s.quadraticCurveTo(70,-16,126,-8),s.lineTo(126,6),s.quadraticCurveTo(70,0,10,6),s.fill()}let e=new En(t);e.colorSpace=Pe,e.anisotropy=zn,oe.fan=i({map:e,metalness:.8,roughness:.35},"ac-fan");let n=document.createElement("canvas");n.width=n.height=256;{let s=n.getContext("2d"),o=s.createRadialGradient(128,128,8,128,128,128);o.addColorStop(0,"rgba(120,120,120,0.0)"),o.addColorStop(.14,"rgba(110,112,115,0.22)"),o.addColorStop(.8,"rgba(140,142,145,0.1)"),o.addColorStop(.96,"rgba(235,235,235,0.22)"),o.addColorStop(1,"rgba(235,235,235,0)"),s.fillStyle=o,s.fillRect(0,0,256,256)}let r=new En(n);return r.colorSpace=Pe,oe.disc=new Pn({map:r,transparent:!0,depthWrite:!1,side:On,opacity:0}),oe.flame=new Pn({color:new ot(2.2,1.1,.5),transparent:!0,opacity:0,blending:Tr,depthWrite:!1,side:On}),oe}var ip=(i,t=.32,e=!1)=>Be(new hr({color:i,roughness:e?.3:t,metalness:e?.85:.05,clearcoat:e?0:.5,clearcoatRoughness:.12}),null,"ac-paint");function cg(i,t,e,n,r=1){let s=e.clone().sub(t).normalize(),o=new _e().setFromUnitVectors(qe(1,0,0),s),a=o.clone().invert(),l=i.attributes.position,c=new L;for(let p=0;p<l.count;p++)c.set(l.getX(p),l.getY(p),l.getZ(p)).sub(t).applyQuaternion(a),l.setXYZ(p,c.x,c.y,c.z);i.computeVertexNormals(),i.computeBoundingSphere();let h=new Se;h.position.copy(t),h.quaternion.copy(o),h.add(new It(i,n));let u=o.clone(),f=new _e,d=qe(1,0,0);return h.userData.deflect=p=>{h.quaternion.copy(u).multiply(f.setFromAxisAngle(d,p*r))},h}function p3(i){let t=Math.tan((i.sweep||0)*Ls),e=Math.tan((i.dihedral||0)*Ls),n=[],r=(o,a,l)=>qe(o,i.y0+(o-i.x0)*e,i.z0+(o-i.x0)*t);if(n.push({P:r(i.x0),c:i.c0,tw:i.twist?i.twist[0]:0}),i.kink){let o=r(i.kink.x);o.z+=(i.c0-i.kink.c)*0,n.push({P:o,c:i.kink.c,tw:i.twist?(i.twist[0]+i.twist[1])/2:0})}let s=r(i.span);if(n.push({P:s,c:i.cTip,tw:i.twist?i.twist[1]:0}),i.winglet){let o=i.winglet;n.push({P:s.clone().add(qe(o.blend||.25,o.blend?o.blend*1.1:.3,(i.cTip-o.c)*.5+.25)),c:i.cTip*.78,tw:0}),n.push({P:s.clone().add(qe((o.blend||.25)+o.h*Math.sin((o.cant||10)*Ls),o.h,(i.cTip-o.c)*.5+o.h*Math.tan((o.sweep||40)*Ls))),c:o.c,tw:0})}return n}function H1(i,t){let e=[0];for(let n=1;n<i.length;n++)e.push(e[n-1]+i[n].P.distanceTo(i[n-1].P));for(let n=1;n<i.length;n++){let r=i[n-1].P.x,s=i[n].P.x;if(t<=s+1e-6||n===i.length-1){let o=Math.min(1,Math.max(0,(t-r)/(s-r||1)));return(e[n-1]+(e[n]-e[n-1])*o)/e[e.length-1]}}return 1}function rp(i,{res:t=1,lights:e=!0,parked:n=!1}={}){d3();let r=i.fuse,s=r.L,o=new $n,a=new $n;o.name=i.id,o.add(a),a.position.set(0,0,-i.cg*s);let l={ailerons:[],elevators:[],rudders:[],flaps:[],spoilers:[],props:[],fans:[],legs:[],burners:[],canards:[]},c=(x,b,S=!0)=>{let y=new It(x,b);return y.castShadow=S,y.receiveShadow=!0,a.add(y),y},h=i.livery,{map:u,rmap:f}=z1(i,n?.5:t),d=Be(new hr({map:u,roughnessMap:f,roughness:h.metal?.9:1,metalness:h.metal?.85:.05,clearcoat:h.metal?0:.45,clearcoatRoughness:.1}),null,"ac-skin");c(B1(r),d);let p=ip(h.wing||"#dfe2e6",.38,h.metal),v=ip(h.accent||h.base,.32),g=ip(h.nacelle||h.base,.3),m=ip(h.belly||h.base,.4),w=(x,b,S)=>{let y=p3(x),T=[];for(let[U,D,O,q]of x.surfaces||[])T.push({name:U,from:H1(y,D),to:H1(y,O),frac:q});let A=su({sections:y,tc:x.tc||.12,camber:x.camber||0,surfaces:T}),P=A.fixed.geometry(),N=x.single?[1]:[1,-1];for(let U of N){c(U>0?P:lg(P),b);for(let D of A.moving){let O=D.mb.geometry(),q=D.hinge0.clone(),W=D.hinge1.clone();U<0&&(O=lg(O),q.x=-q.x,W.x=-W.x);let tt=cg(O,q,W,b,U);tt.children[0].castShadow=!0,a.add(tt),(D.name==="aileron"?l.ailerons:D.name==="flap"?l.flaps:D.name==="elevator"?l.elevators:D.name==="rudder"?l.rudders:l.spoilers).push({pivot:tt,side:U})}}return y},M=w(i.wing,p,"wing");if(i.htail&&w(i.htail,i.htail.mat==="accent"?v:p,"htail"),i.canard){let x=w(i.canard,p,"canard")}if(i.vtail){let x=i.vtail,b=Math.tan(x.sweep*Ls),S=[{P:qe(0,x.y0,x.z0),c:x.c0},{P:qe(0,x.y0+x.h,x.z0+x.h*b),c:x.cTip}];x.dorsal&&S.unshift({P:qe(0,x.y0-.05,x.z0-x.dorsal),c:x.c0+x.dorsal});let y=x.rudder?[{name:"rudder",from:x.dorsal?.08:.02,to:.96,frac:x.rudder}]:[],T=su({sections:S,tc:x.tc||.1,surfaces:y}),A=x.z0,P=x.c0+x.h*b,N=x.y0,U=Be(new hr({map:k1(i),roughness:.3,metalness:.05,clearcoat:.5,clearcoatRoughness:.1}),D=>{D.vertexShader=D.vertexShader.replace("#include <uv_vertex>",`#include <uv_vertex>
vMapUv = vec2((position.z - (${A.toFixed(3)})) / ${P.toFixed(3)}, (position.y - (${N.toFixed(3)})) / ${x.h.toFixed(3)});`)},"ac-fin-"+i.id);c(T.fixed.geometry(),U);for(let D of T.moving){let O=cg(D.mb.geometry(),D.hinge0,D.hinge1,U,1);a.add(O),l.rudders.push({pivot:O,side:1})}x.twin}if(i.vtail2)for(let x of[-1,1]){let b=i.vtail2,S=Math.tan(b.sweep*Ls),y=b.cant*Ls,T=[{P:qe(x*b.x0,b.y0,b.z0),c:b.c0},{P:qe(x*(b.x0+b.h*Math.sin(y)),b.y0+b.h*Math.cos(y),b.z0+b.h*S),c:b.cTip}],A=su({sections:T,tc:.06,surfaces:[{name:"rudder",from:.05,to:.9,frac:.72}]});c(A.fixed.geometry(),v);for(let P of A.moving){let N=cg(P.mb.geometry(),P.hinge0,P.hinge1,v,1);a.add(N),l.rudders.push({pivot:N,side:1})}}for(let x of i.engines||[])for(let b of x.x===0?[0]:[1,-1]){let S=x.x*(b||1),y=new $n;if(y.position.set(S,x.y,x.z),a.add(y),x.type==="fan"){let T=x.R,A=x.len,P=Pr([[.9*T,-.005*A],[.97*T,.04*A],[T,.2*A],[.99*T,.45*A],[.93*T,.75*A],[.84*T,A]],40),N=Pr([[.8*T,.2*A],[.83*T,.06*A],[.86*T,.005*A],[.9*T,-.005*A]],40),U=Pr([[.84*T,A],[.66*T,A],[.6*T,1.08*A],[.5*T,1.22*A],[.42*T,1.3*A]],32),D=Pr([[.4*T,1.3*A],[.3*T,1.36*A],[.02,1.52*A]],24);for(let[W,tt]of[[P,g],[N,oe.metal],[U,oe.darkMetal],[D,oe.darkMetal]]){let Z=new It(W,tt);Z.castShadow=!0,tt.side=On,y.add(Z)}let O=new It(new qr(.8*T,40).rotateY(Math.PI),oe.fan);O.position.z=.2*A,y.add(O);let q=new It(Pr([[.02,.05*A],[.14*T,.1*A],[.26*T,.2*A]],24),oe.metal);if(y.add(q),l.fans.push(O),x.pylon){let W=new Xe(.22*T,x.pylon.h,A*.9);W.translate(0,T+x.pylon.h/2-.1,A*.55);let tt=new It(W,p);tt.castShadow=!0,y.add(tt)}if(x.side){let W=new Xe(x.side,.25*T,A*.6);W.translate(-Math.sign(S)*x.side/2,0,A*.5);let tt=new It(W,g);y.add(tt)}}else if(x.type==="jet"){let T=x.R,A=Pr([[T,0],[T*.98,.5],[T*.86,1.1]],28),P=new It(A,oe.darkMetal);oe.darkMetal.side=On,y.add(P);let N=new It(new $e(T*.8,T*.8,.02,24,1,!0).rotateX(Math.PI/2),oe.black);N.position.z=1,y.add(N);let U=new It(new hi(T*.75,x.flame||5,20,1,!0).rotateX(-Math.PI/2),oe.flame);U.position.z=1.1+(x.flame||5)/2,y.add(U),l.burners.push(U)}else if(x.type==="prop"||x.type==="turboprop"){if(x.nacelle){let at=x.nacelle,lt=Pr(at.profile,28),Bt=new It(lt,g);g.side=On,Bt.castShadow=!0,y.add(Bt)}let T=new $n;T.position.z=x.propZ||0,y.add(T);let A=x.spinner||[.18,.5];T.add(new It(Pr([[.001,-A[1]],[A[0]*.55,-A[1]*.7],[A[0]*.9,-A[1]*.3],[A[0],0],[A[0]*.95,.12]],24),x.spinnerMat==="accent"?v:oe.metal));let P=new Lo,N=x.R,U=x.blades,O=su({sections:[{P:qe(0,A[0]*.6,-.05),c:N*.14,tw:-48},{P:qe(0,N*.55,-.02),c:N*.16,tw:-28},{P:qe(0,N,0),c:N*.08,tw:-14}],tc:.1,C:qe(1,0,0),K:6}).fixed.geometry(),q=[];for(let at=0;at<U;at++)q.push(O.clone().rotateZ(at/U*Math.PI*2+(x.phase||0)));let W=m3(q),tt=new It(W,oe.black);tt.castShadow=!0,T.add(tt);let Z=new It(new qr(N,48),oe.disc.clone());Z.position.z=-.02,T.add(Z),l.props.push({spin:T,blades:tt,disc:Z,dir:x.dir||1})}}for(let x of i.struts||[])for(let b of[1,-1]){let S=qe(b*x.a[0],x.a[1],x.a[2]),y=qe(b*x.b[0],x.b[1],x.b[2]),T=S.distanceTo(y),A=new $e(x.r,x.r,T,10).scale(1,1,2.4),P=new It(A,p);P.castShadow=!0,P.position.copy(S).add(y).multiplyScalar(.5),P.quaternion.setFromUnitVectors(qe(0,1,0),y.clone().sub(S).normalize()),a.add(P)}for(let x of i.extras||[]){let b;if(x.type==="ellipsoid"?b=new It(new Zn(1,32,16).scale(x.s[0],x.s[1],x.s[2]),x.mat==="wing"?p:x.mat==="belly"?m:x.mat==="dark"?oe.black:x.mat==="metal"?oe.metal:v):x.type==="disc"?b=new It(new qr(x.r,32).rotateY(Math.PI),x.mat==="dark"?oe.black:oe.darkMetal):x.type==="box"?b=new It(new Xe(x.s[0],x.s[1],x.s[2]),x.mat==="dark"?oe.black:x.mat==="wing"?p:v):x.type==="lathe"&&(b=new It(Pr(x.profile,28),x.mat==="dark"?oe.black:x.mat==="metal"?oe.metal:v)),b.position.set(...x.p),x.rot&&b.rotation.set(...x.rot),b.castShadow=!0,b.receiveShadow=!0,a.add(b),x.mirror){let S=b.clone();S.position.x=-S.position.x,x.rot&&S.rotation.set(x.rot[0],-x.rot[1],-x.rot[2]),a.add(S)}}if(i.canopy){let x=i.canopy,b=new Zn(1,40,20,0,Math.PI*2,0,Math.PI/2).scale(x.w/2,x.h,(x.z1-x.z0)/2),S=new It(b,oe.glass);S.position.set(0,x.y,(x.z0+x.z1)/2),S.renderOrder=2,a.add(S);for(let T of x.pilots||[(x.z0+x.z1)/2]){let A=new It(new Zn(.13,16,12),oe.pilot);A.position.set(0,x.y+.12,T),a.add(A);let P=new It(new ro(.2,.35,4,10),oe.pilot);P.position.set(0,x.y-.25,T+.05),a.add(P)}let y=new It(new lo(1,.035/Math.max(x.w/2,.3),6,32,Math.PI).scale(x.w/2,x.h,1),oe.black);y.position.set(0,x.y,x.z0+(x.z1-x.z0)*(x.frameAt||.3)),a.add(y)}if(i.windscreen){let x=i.windscreen,b=new Zn(1,32,12,-Math.PI/2,Math.PI,0,Math.PI/2).scale(x.w/2,x.h,x.d),S=new It(b,oe.glass);S.position.set(0,x.y,x.z),S.rotation.y=Math.PI,S.renderOrder=2,a.add(S)}let _=[];{let x=i.gear.legs.find(S=>!S.steer&&!S.tail),b=i.gear.legs.find(S=>S.steer&&!S.tail);if(x&&b&&!b._fitted){let S=x.y-x.len-x.r,y=x.z-b.z;b.len=Math.max(.05,b.y-b.r-(S+y*Math.tan(.6*Ls))),b._fitted=!0}}for(let x of i.gear.legs)for(let b of x.x===0?[0]:[1,-1]){let S=x.x*(b||1),y=new $n;y.position.set(S,x.y,x.z),a.add(y);let T=-x.len,A=x.r,P=x.w,N=x.n||1,U=new It(new $e(x.sr||A*.16,x.sr||A*.16,x.len,10).translate(0,-x.len/2,0),oe.strut);U.castShadow=!0,y.add(U);let D=new It(new $e((x.sr||A*.16)*1.45,(x.sr||A*.16)*1.45,x.len*.45,10).translate(0,-x.len*.22,0),oe.gearBay);y.add(D);let{tyre:O,hub:q}=O1(A,P),W=N===1?[[0,0]]:N===2?[[-(P/2+.06),0],[P/2+.06,0]]:[[-(P/2+.06),-A*1.15],[P/2+.06,-A*1.15],[-(P/2+.06),A*1.15],[P/2+.06,A*1.15]],tt=[];if(N===4){let Z=new It(new Xe(.18,.18,A*2.6),oe.strut);Z.position.y=T,y.add(Z)}if(N>=2){let Z=new It(new $e(.05,.05,P*2+.2,8).rotateZ(Math.PI/2),oe.strut);Z.position.y=T,y.add(Z)}for(let[Z,at]of W){let lt=new $n;lt.position.set(Z,T,at);let Bt=new It(O,oe.tyre),Ct=new It(q,oe.strut);Bt.castShadow=!0,lt.add(Bt,Ct),y.add(lt),tt.push(lt)}if(x.spat){let Z=new It(new Zn(1,24,12).scale(P*.9,A*.75,A*1.7),v);Z.position.set(0,T+A*.15,-A*.1),Z.castShadow=!0,y.add(Z)}l.legs.push({pivot:y,retract:x.retract||null,steer:!!x.steer,wheels:tt,r:A,side:b,base:y.quaternion.clone(),tail:!!x.tail}),_.push({x:S,y:x.y+T-A,z:x.z-i.cg*s,steer:!!x.steer,tail:!!x.tail,r:A,main:!x.steer&&!x.tail})}if(e){let x=M[M.length-1].P,b=M.length>3&&i.wing.winglet?M[M.length-3].P:x,S=[],y=[],T=[],A=[],P=(U,D,O,q=-1)=>{S.push(U.x,U.y,U.z),y.push(...D),T.push(O),A.push(q)};P(qe(b.x+.05,b.y,b.z+.3),[.2,4,.8],.25),P(qe(-b.x-.05,b.y,b.z+.3),[4,.15,.1],.25),P(qe(b.x+.05,b.y,b.z+.6),[6,6,6.5],.3,-3),P(qe(-b.x-.05,b.y,b.z+.6),[6,6,6.5],.3,-3),P(qe(0,i.tailLightY??r.H*.1,s+.1),[3,3,3],.2),P(qe(0,gl(r,.45).top+.08,s*.45),[5,.2,.1],.25,-2),P(qe(0,gl(r,.55).bot-.08,s*.55),[5,.2,.1],.25,-2);let N=hl("aircraft-lights",{pos:S,col:y,size:T,seq:A},{day:.55,maxPx:22,minPx:1.5,parent:a,fade:8e-5});l.lights=N}return o.traverse(x=>{x.isMesh&&(x.frustumCulled=!1)}),{root:o,body:a,parts:l,gearPoints:_,spec:i,materials:{skin:d,wingMat:p,accent:v,nacMat:g}}}function m3(i){let t=[],e=[],n=[],r=[],s=0;for(let a of i){let l=a.attributes.position,c=a.attributes.normal,h=a.attributes.uv;for(let u=0;u<l.count;u++)t.push(l.getX(u),l.getY(u),l.getZ(u)),e.push(c.getX(u),c.getY(u),c.getZ(u)),n.push(h?h.getX(u):0,h?h.getY(u):0);for(let u of a.index.array)r.push(u+s);s+=l.count}let o=new Pt;return o.setAttribute("position",new ct(t,3)),o.setAttribute("normal",new ct(e,3)),o.setAttribute("uv",new ct(n,2)),o.setIndex(r),o.computeBoundingSphere(),o}function hg(i,t,e){let n=i.parts;for(let r of n.ailerons)r.pivot.userData.deflect(-t.roll*.35*r.side);for(let r of n.elevators)r.pivot.userData.deflect(-t.pitch*.4);for(let r of n.rudders)r.pivot.userData.deflect(t.yaw*.45);for(let r of n.flaps)r.pivot.userData.deflect(t.flaps*.6);for(let r of n.props){let s=t.rpm??t.throttle,o=!!t.engineOn;r.spin.rotation.z+=e*r.dir*(o?70+s*150:.6);let a=o?1:0;r.disc.material.opacity=a*(t.cockpit?.22:.6+.4*s),r.blades.visible=!o}for(let r of n.fans)r.rotation.z+=e*(6+(t.rpm??t.throttle)*60);for(let r of n.burners){let s=Math.max(0,(t.throttle-.92)/.08);r.material.opacity=s*(.75+.25*Math.random()),r.scale.set(1,1,.6+.5*s)}for(let r of n.legs){if(!r.retract)continue;let s=t.gearT,o=s*Math.PI/2*.98,a=new _e;r.retract==="in"?a.setFromAxisAngle(qe(0,0,1),-o*(r.side||1)):r.retract==="fwd"?a.setFromAxisAngle(qe(1,0,0),-o):a.setFromAxisAngle(qe(1,0,0),o),r.pivot.quaternion.copy(r.base).multiply(a),r.pivot.visible=s<.995}for(let r of n.legs)r.steer&&(r.pivot.rotation.y=t.steer*.5*(1-t.gearT));for(let r of n.legs)for(let s of r.wheels)s.rotation.x+=e*(t.groundSpeed||0)/r.r}var au=[{id:"engine",name:"Engine tuning",desc:"More power / thrust",unit:"+7% thrust per level"},{id:"spool",name:"Throttle response",desc:"Faster spool-up and throttle response (acceleration)",unit:"-14% spool time"},{id:"aero",name:"Drag reduction",desc:"Sealed gaps, smoother skin, cleaner cooling flow (top speed)",unit:"-4% parasite drag"},{id:"weight",name:"Weight saving",desc:"Lighter interior, systems and avionics",unit:"-2.5% mass"},{id:"controls",name:"Control actuators",desc:"Faster, stronger control surfaces (roll and pitch rate)",unit:"+8% authority"},{id:"stability",name:"Stability augmentation",desc:"Yaw damper and pitch damping (steadier handling)",unit:"+15% damping"},{id:"brakes",name:"Brakes & spoilers",desc:"Carbon brakes, stronger speed brakes",unit:"+12% braking"},{id:"structure",name:"Structural reinforcement",desc:"Internal strengthening: higher g and speed limits",unit:"+5% g / Vne"}],G1="tinyflight.upgrades.v6",ou={};try{ou=JSON.parse(localStorage.getItem(G1)||"{}")||{}}catch{ou={}}function Ps(i){let t=ou[i]||{},e={};for(let n of au)e[n.id]=Math.max(0,Math.min(5,t[n.id]|0));return e}function ug(i,t,e){let n=Ps(i);n[t]=Math.max(0,Math.min(5,e)),ou[i]=n;try{localStorage.setItem(G1,JSON.stringify(ou))}catch{}return n}function fg(i,t){let e={...i};return e.thrustK=1+.07*t.engine,e.spoolK=Math.pow(.86,t.spool),e.cd0=i.cd0*(1-.04*t.aero),e.mass=i.mass*(1-.025*t.weight),e.ctrlK=1+.08*t.controls,e.dampK=1+.15*t.stability,e.brakeK=1+.12*t.brakes,e.gMax=i.gMax*(1+.05*t.structure),e.Vne=i.Vne*(1+.05*t.structure),e}var ei=9.81,xl=1.225,se=()=>new L,vr={a:se(),b:se(),c:se(),d:se(),f:se(),u:se(),r:se(),q:new _e,qi:new _e},V1=i=>xl*Math.exp(-Math.max(0,i)/8500);function sp(i,t,e){let n=fg(i.perf,t),r=i.dims.span,s=i.dims.L,o=n.S,a=r*r/o,l=2*Math.PI*a/(a+2)*.92,c=i.perf.glider?.35:(i.wing.camber||0)>.015?.28:i.wing.camber?.18:.05,h=n.mass,u=.5*xl*n.Vcruise*n.Vcruise,f=(n.clmax-c)/l,d=Math.max(-.02,(h*ei/(u*o)-c)/l),p=n.pitch,v={ail:n.roll*Math.PI/180*4.2*n.ctrlK,rollDamp:4.2*n.dampK,alpha:11*p*p,pitchDamp:.7*Math.sqrt(11*p*p)*n.dampK,yawStab:7*p*p+.8,yawDamp:1.3*Math.sqrt(7*p*p+.8)*n.dampK};v.elev=v.alpha*(f+.14-d)*n.ctrlK,v.rud=v.yawStab*.22*n.ctrlK;let g=se().set(h*(s*.28)**2,h*(.26*Math.hypot(s,r))**2,h*(r*.2)**2);{let S=Math.max(.2,...e.filter(P=>P.main).map(P=>P.z)),y=Math.pow(n.Vs*1.12/n.Vcruise,2),T=3.2*h*ei*S/g.x/y,A=Math.max(1,T/v.elev);v.elev*=A,v.alpha*=A,v.pitchDamp*=Math.sqrt(A)}let m=!n.prop,w=e.map(S=>({...S,pos:se().set(S.x,S.y,S.z)})),M=i.fuse,_=i.cg*M.L,x=[{name:"nose",pos:se().set(0,0,-_-.2)},{name:"tail",pos:se().set(0,M.H*.3,M.L-_)},{name:"belly",pos:se().set(0,-M.H/2,0)},{name:"right wingtip",pos:se().set(r/2,i.wing.y0+(r/2-i.wing.x0)*Math.tan((i.wing.dihedral||0)*Math.PI/180),i.wing.z0+(r/2-i.wing.x0)*Math.tan((i.wing.sweep||0)*Math.PI/180)-_)}];x.push({name:"left wingtip",pos:x[3].pos.clone().setX(-r/2)});for(let S of i.engines||[])if(S.type==="fan"||S.type==="turboprop")for(let y of[1,-1])x.push({name:"engine nacelle",pos:se().set(S.x*y,S.y-(S.R||.6)*(S.type==="fan"?1:.35),S.z+1-_)});if(i.engines&&i.engines[0]&&i.engines[0].type!=="jet"&&i.engines[0].type!=="fan")for(let S of i.engines)for(let y of S.x?[1,-1]:[0])x.push({name:"propeller",pos:se().set(S.x*y,S.y-S.R,(S.z||0)+(S.propZ||0)-_),prop:!0});return{spec:i,perf:n,K:v,AR:a,CLa:l,CL0:c,aStall:f,aBias:d,S:o,m:h,I:g,isJet:m,taildragger:e.some(S=>S.tail),pos:se(),vel:se(),q:new _e,w:se(),throttle:0,rpm:0,flaps:0,flapsT:0,gearDown:!0,gearT:0,retractable:i.gear.legs.some(S=>S.retract),brake:0,spoiler:0,parkBrake:!1,ctrl:{pitch:0,roll:0,yaw:0},surf:{pitch:0,roll:0,yaw:0},steer:0,assist:!0,grounded:!0,crashed:null,alpha:0,beta:0,ias:0,tas:0,gs:0,vs:0,g:1,mach:0,alt:0,agl:0,stall:!1,overspeed:0,overG:0,touchdown:null,lastVs:0,airTime:0,onRunway:!0,belly:!1,groundSpeed:0,gear:w,hard:x,time:0}}function op(i,{x:t,z:e,heading:n,alt:r=0,speed:s=0}){let o=n*Math.PI/180;i.q.setFromEuler(new bn(0,-o+Math.PI/2-Math.PI/2,0,"YXZ")),i.q.setFromAxisAngle(new L(0,1,0),-o),i.w.set(0,0,0),i.crashed=null,i.touchdown=null,i.overspeed=0,i.overG=0,i.belly=!1,i.throttle=0,i.rpm=0,i.brake=0,i.spoiler=0;let a=new L(0,0,-1).applyQuaternion(i.q);if(r>0){i.gearDown=!i.retractable||r<400,i.gearT=i.gearDown?0:1,i.flaps=0,i.flapsT=0,i.pos.set(t,Ie(t,e)+r,e),i.vel.copy(a).multiplyScalar(s),i.grounded=!1;let l=V1(i.pos.y),c=i.m*ei/(.5*l*s*s*i.S),h=Math.min(i.aStall*.8,(c-i.CL0)/i.CLa);i.q.multiply(new _e().setFromAxisAngle(new L(1,0,0),h)),i.throttle=i.rpm=i.isJet?.72:.75}else{i.gearDown=!0,i.gearT=0,i.flaps=0,i.flapsT=0,i.vel.set(0,0,0),i.grounded=!0;let l=i.gear.find(f=>f.main),c=i.gear.find(f=>f.tail),h=0;l&&c&&(h=Math.atan2(c.y-l.y,c.z-l.z)),i.q.multiply(new _e().setFromAxisAngle(new L(1,0,0),h));let u=Math.min(...i.gear.map(f=>f.pos.clone().applyQuaternion(i.q).y));i.pos.set(t,Ds(t,e)-u+.02,e)}}function Ds(i,t){return Ie(i,t)+(iu(i,t)?.16:0)}function g3(i,t){let e=i.ctrl,n=i.surf,r=i.K,s=Math.max(.02,i.qd/i.qref),o=i.bank,a=i.pitchAngle;if(!i.assist||i.grounded){n.roll+=(e.roll-n.roll)*Math.min(1,t*12),n.pitch+=(e.pitch-n.pitch)*Math.min(1,t*12),n.yaw+=(e.yaw-n.yaw)*Math.min(1,t*8),i.grounded&&(n.yaw=e.roll*.8);return}let l=i.perf.roll*Math.PI/180*Math.min(1.1,Math.sqrt(s)),c=e.roll*l;Math.abs(e.roll)<.05&&(c=Math.abs(o)<70*Math.PI/180?-o*1.6:0),c=Math.max(-l,Math.min(l,c));let h=-i.w.z;n.roll=Math.max(-1,Math.min(1,(c*r.rollDamp*Math.sqrt(s)+(c-h)*5)/(r.ail*s+.001)));let u=Math.min(i.perf.gMax*.85,1+(i.perf.gMax-1)*.85),f=-Math.min(1.5,i.perf.gMax*.3),d=Math.max(.2,Math.cos(o)),p=e.pitch>=0?Math.cos(i.gamma)/d+e.pitch*(u-1):Math.cos(i.gamma)/d*(1+e.pitch)+e.pitch*-f;p=Math.max(f,Math.min(u,p));let g=(p*i.m*ei/Math.max(1,i.qd*i.S)-i.CL0-i.flapsT*.45)/i.CLa;g=Math.max(-i.aStall*.7,Math.min(i.aStall-.035,g));let m=r.alpha*(g-i.aBias)/r.elev;n.pitch=Math.max(-1,Math.min(1,m+(g-i.alpha)*2.2-i.w.x*.25/Math.sqrt(s))),n.yaw=Math.max(-1,Math.min(1,i.beta*6+e.yaw))}function ap(i,t,e){if(i.crashed)return;let n=i.spec,r=i.perf,s=i.K;i.time+=t;let o=vr.qi.copy(i.q).invert(),a=vr.f.set(0,0,-1).applyQuaternion(i.q),l=vr.u.set(0,1,0).applyQuaternion(i.q),c=vr.r.set(1,0,0).applyQuaternion(i.q),h=i.throttle;i.rpm+=(h-i.rpm)*Math.min(1,t/(i.rpm<h?i.spoolTime||1:1.2)),i.spoolTime||(i.spoolTime=(i.isJet?r.afterburner?2.5:4.5:.6)*r.spoolK),i.flapsT+=Math.max(-t*.25,Math.min(t*.25,i.flaps-i.flapsT)),i.gearT+=Math.max(-t/5,Math.min(t/5,(i.gearDown?0:1)-i.gearT)),i.alt=i.pos.y;let u=V1(i.alt),f=u/xl,d=vr.a.copy(i.vel).applyQuaternion(o),p=d.length();i.tas=p,i.ias=p*Math.sqrt(f),i.mach=p/(340.3-.0039*Math.max(0,i.alt)),i.alpha=p>.5?Math.atan2(-d.y,-d.z):0,i.beta=p>.5?Math.asin(Math.max(-1,Math.min(1,d.x/p))):0,i.qd=.5*u*p*p,i.qref=.5*xl*r.Vcruise*r.Vcruise;let v=Math.hypot(a.x,a.z);i.pitchAngle=Math.atan2(a.y,v),i.headingRad=Math.atan2(a.x,-a.z),i.headingDeg=i.headingRad*180/Math.PI,i.bank=Math.atan2(-c.y,l.y),i.gamma=p>1?Math.asin(Math.max(-1,Math.min(1,i.vel.y/p))):0,g3(i,t);let g=i.surf,m=i.alpha,w=i.flapsT,M=i.CL0+w*.45,_=r.clmax+w*.65,x=-r.clmax*.75,b=(_-M)/i.CLa,S=(x-M)/i.CLa,y;if(m>b){let xt=m-b;y=_*Math.max(.55,1-xt/.3),m>.6&&(y=Math.max(y*.4,1.15*Math.sin(2*m)))}else if(m<S){let xt=S-m;y=x*Math.max(.55,1-xt/.3),m<-.6&&(y=Math.min(y*.4,1.15*Math.sin(2*m)))}else y=M+i.CLa*m;i.stall=m>b*.97&&!i.grounded&&p>5;let T=r.cd0+y*y/(Math.PI*r.e*i.AR)+w*.045+(i.retractable?(1-i.gearT)*.018:0)+i.spoiler*.06+1.1*Math.pow(Math.sin(Math.min(Math.abs(m),1.4)),2)*(Math.abs(m)>b?1:.15)+i.beta*i.beta*.6,A=r.afterburner?.92:.8;i.mach>A&&(T+=.25*Math.pow(i.mach-A,2)*10+(i.mach>1?.012:0)),i.spoiler>0&&(y*=1-.3*i.spoiler);let P=vr.b.set(0,-r.mass*ei,0);if(p>.5){let xt=vr.c.copy(i.vel).multiplyScalar(1/p),zt=vr.d.copy(l).addScaledVector(xt,-l.dot(xt)).normalize();P.addScaledVector(zt,i.qd*i.S*y),P.addScaledVector(xt,-i.qd*i.S*T);let he=se().copy(c).addScaledVector(xt,-c.dot(xt)).normalize();P.addScaledVector(he,-i.qd*i.S*.9*i.beta)}let N;if(i.isJet){let xt=(r.afterburner?r.thrust/1.5:r.thrust)*r.engines*r.thrustK,zt=r.afterburner&&i.throttle>.95?(r.thrust-r.thrust/1.5)*r.engines*r.thrustK*Math.min(1,(i.rpm-.9)/.1):0;N=(xt*Math.min(1,i.rpm/.95)+Math.max(0,zt))*Math.pow(f,.8)*(1-.22*Math.min(i.mach,1.2)),i.burner=zt>0}else{let xt=r.power*r.engines*r.thrustK*i.rpm*Math.pow(f,.85);N=Math.min(xt*.021,xt*.8/Math.max(p,8))}i.thrust=N,P.addScaledVector(a,N);let U=i.qd/i.qref,D=Math.sqrt(Math.max(U,0)),O=-i.w.z,q=i.w.x,W=-i.w.y,tt=i.stall?Math.sin(i.time*1.7+1.3)*1.2*U:0,Z=s.ail*g.roll*U-(s.rollDamp*D+.3)*O-1.4*i.beta*U+tt,at=Math.max(-.5,Math.min(.6,m)),lt=s.elev*g.pitch*U-s.alpha*(at-i.aBias-w*.02)*U-(s.pitchDamp*D+.25)*q,Bt=s.rud*g.yaw*U+s.yawStab*i.beta*U-(s.yawDamp*D+.25)*W-.04*s.ail*g.roll*U,Ct=vr.a.set(lt,-Bt,-Z),ae=se();i.grounded=!1,i.onRunway=iu(i.pos.x,i.pos.z);let ie=se().copy(i.w).applyQuaternion(i.q),ee=0,it=i.gearT<.05;for(let xt of i.gear){if(!it&&!xt.fixedGear&&i.retractable)continue;let zt=se().copy(xt.pos).applyQuaternion(i.q),he=se().copy(i.pos).add(zt),ut=Ds(he.x,he.z),pt=ut-he.y;if(pt<=0)continue;i.grounded=!0;let vt=se().copy(i.vel).add(se().crossVectors(ie,zt));!i.touchdown&&i.airTime>1.5&&(i.touchdown={vs:-vt.y,t:i.time});let mt=Math.max(0,W1(i)*Math.min(pt,.6)-x3(i)*vt.y);ee+=mt;let Mt=se().copy(a).setY(0).normalize();if(xt.steer){let F=i.steer*(xt.tail?-.35:.6)*Math.min(1,12/Math.max(3,i.groundSpeed));Mt.applyAxisAngle(se().set(0,1,0),-F)}let Vt=se().crossVectors(Mt,se().set(0,1,0)).normalize(),Wt=i.onRunway?1:.75,V=vt.dot(Vt),Y=vt.dot(Mt),I=-Math.max(-.85*Wt*mt,Math.min(.85*Wt*mt,V*r.mass*1.5)),X=(i.onRunway?.015:.06)*mt,rt=xt.main?i.brake*(i.taildragger?.3:.55)*r.brakeK*Wt*mt:0,R=-Math.sign(Y)*Math.min(Math.abs(Y)*r.mass*2,X+rt),E=se().set(0,mt,0).addScaledVector(Vt,I).addScaledVector(Mt,R);P.add(E),ae.add(se().crossVectors(zt,E))}i.wheelLoad=ee;for(let xt of i.hard){if(xt.prop&&i.gearT>.5)continue;let zt=se().copy(xt.pos).applyQuaternion(i.q),he=se().copy(i.pos).add(zt),ut=Ds(he.x,he.z)-he.y;if(ut<=0)continue;let pt=se().copy(i.vel).add(se().crossVectors(ie,zt)),vt=pt.length();if(xt.name==="tail"&&-pt.y<2.5&&vt<90){i.tailStrike||(i.tailStrike=i.time);let Mt=se().set(0,r.mass*ei*Math.min(ut/.2,2),0).addScaledVector(se().copy(pt).setY(0),-r.mass*.3);P.add(Mt),ae.add(se().crossVectors(zt,Mt));continue}if(xt.name==="belly"&&!it&&-pt.y<3.5&&Math.abs(i.bank)<.35){i.belly=!0,i.grounded=!0;let Mt=r.mass*ei*1.2*Math.min(ut/.3,3)-pt.y*r.mass*2,Vt=se().set(0,Math.max(0,Mt),0).addScaledVector(se().copy(pt).setY(0),-r.mass*.6);P.add(Vt),ae.add(se().crossVectors(zt,Vt));continue}if(vt>6||ut>.8||xt.name==="nose"||xt.name==="propeller")return lu(i,xt.name==="propeller"?"propeller strike":xt.name+" hit the ground");let mt=se().set(0,r.mass*ei*ut*8,0).addScaledVector(pt,-r.mass*1.5);P.add(mt),ae.add(se().crossVectors(zt,mt))}if(i.touchdown&&!i.touchdown.checked){i.touchdown.checked=!0;let xt=r.mass>2e4?3.2:r.afterburner?4:3.6;if(i.touchdown.vs>xt*1.25)return lu(i,`landing gear collapsed (touchdown at ${i.touchdown.vs.toFixed(1)} m/s)`);i.gearT>.05&&i.retractable}Number.isFinite(P.x+P.y+P.z+ae.x+ae.y+ae.z+Ct.x+Ct.y+Ct.z)||(P.set(0,-r.mass*ei,0),ae.set(0,0,0),Ct.set(0,0,0));let ft=se().copy(P).multiplyScalar(1/r.mass);i.vel.addScaledVector(ft,t),i.pos.addScaledVector(i.vel,t),i.g=(ft.dot(l)+ei*l.y)/ei;let wt=ae.applyQuaternion(o);Ct.x+=wt.x/i.I.x,Ct.y+=wt.y/i.I.y,Ct.z+=wt.z/i.I.z,i.grounded&&(Ct.z-=i.w.z*2.5,Ct.x-=i.w.x*.8),i.w.addScaledVector(Ct,t);let te=i.w.length();if(te>1e-6&&(i.q.multiply(vr.q.setFromAxisAngle(vr.c.copy(i.w).multiplyScalar(1/te),te*t)),i.q.normalize()),Number.isFinite(i.pos.x+i.pos.y+i.pos.z+i.vel.x+i.vel.y+i.vel.z+i.q.x+i.q.y+i.q.z+i.q.w+i.w.x+i.w.y+i.w.z)?(i._good||(i._good={pos:se(),vel:se(),q:new _e}),i._good.pos.copy(i.pos),i._good.vel.copy(i.vel),i._good.q.copy(i.q)):(i._good&&(i.pos.copy(i._good.pos),i.vel.copy(i._good.vel),i.q.copy(i._good.q)),i.w.set(0,0,0)),i.vs=i.vel.y,i.groundSpeed=Math.hypot(i.vel.x,i.vel.z),i.agl=i.pos.y-Ds(i.pos.x,i.pos.z),i.grounded?i.groundSpeed<30&&(i.airTime=0):i.airTime+=t,i.grounded&&(i.touchdown=i.touchdown&&i.time-i.touchdown.t<3?i.touchdown:null),!i.grounded&&i.ias>r.Vne*1.2){if(i.overspeed+=t,i.overspeed>2)return lu(i,"structural failure: overspeed beyond Vne")}else i.overspeed=Math.max(0,i.overspeed-t);if(!i.grounded&&(i.g>r.gMax*1.5||i.g<-r.gMax*.75)){if(i.overG+=t,i.overG>.25)return lu(i,`structural failure at ${i.g.toFixed(1)} g`)}else i.overG=0;if(e&&e.hit&&e.hit(i))return lu(i,e.lastHit||"collision")}function W1(i){if(!i._k){let t=Math.max(1,i.gear.filter(e=>e.main).length);i._k=i.perf.mass*ei/(t*.09)*1.15,i._c=2*.6*Math.sqrt(i._k*i.perf.mass/(t+1))}return i._k}function x3(i){return W1(i),i._c}function lu(i,t){return i.crashed=t,i.vel.set(0,0,0),i.w.set(0,0,0),!0}function cu(i,t){let e=fg(i.perf,t),n=e.S,r=i.dims.span**2/n,s=e.mass,o=u=>e.prop?Math.min(e.power*e.engines*e.thrustK*.021,e.power*e.engines*e.thrustK*.8/Math.max(u,8)):e.thrust*e.engines*e.thrustK*(1-.22*Math.min(u/340,1.2)),a=u=>{let f=.5*xl*u*u,d=s*ei/(f*n),p=e.cd0+d*d/(Math.PI*e.e*r),v=u/340,g=e.afterburner?.92:.8;return v>g&&(p+=.25*(v-g)**2*10+(v>1?.012:0)),f*n*p},l=0,c=0;for(let u=10;u<700;u+=1){let f=o(u),d=a(u);f>d&&(l=u),c=Math.max(c,(f-d)*u/(s*ei))}let h=Math.sqrt(2*s*ei/(xl*n*e.clmax));return{vmax:Math.min(l,e.Vne),vs:h,climb:c,tw:o(0)/(s*ei),roll:e.roll*e.ctrlK,gMax:e.gMax,mass:s,glide:e.glider?Math.round(.5*Math.sqrt(Math.PI*e.e*r/e.cd0)):null}}var Po=new Set,v3=[],X1=[],Zi={dx:0,dy:0,wheel:0,down:!1},hu={invert:!1};addEventListener("keydown",i=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(i.code)&&i.preventDefault(),!(i.target&&(i.target.tagName==="INPUT"||i.target.tagName==="SELECT"))){if(!Po.has(i.code)){v3.push(i.code);for(let t of X1)t(i.code,i)}Po.add(i.code)}});addEventListener("keyup",i=>Po.delete(i.code));addEventListener("blur",()=>Po.clear());var vl=i=>Po.has(i),q1=()=>Po.has("ShiftLeft")||Po.has("ShiftRight");function Y1(i){X1.push(i)}function $1(){let i=vl("ArrowUp"),t=vl("ArrowDown"),e=(i?1:0)-(t?1:0);hu.invert&&(e=-e);let n=(vl("ArrowLeft")?1:0)-(vl("ArrowRight")?1:0);return{pitch:e,roll:n}}function Z1(i){i.addEventListener("pointerdown",t=>{Zi.down=!0,i.setPointerCapture(t.pointerId)}),i.addEventListener("pointerup",t=>{Zi.down=!1;try{i.releasePointerCapture(t.pointerId)}catch{}}),i.addEventListener("pointermove",t=>{Zi.down&&(Zi.dx+=t.movementX,Zi.dy+=t.movementY)}),i.addEventListener("wheel",t=>{Zi.wheel+=Math.sign(t.deltaY),t.preventDefault()},{passive:!1})}function K1(){let i={dx:Zi.dx,dy:Zi.dy,wheel:Zi.wheel};return Zi.dx=Zi.dy=Zi.wheel=0,i}var cp=["chase","cockpit","orbit","flyby"],Yt={mode:"chase",yaw:.6,pitch:.18,dist:1,flyby:null,pos:new L,look:new L,init:!1},Dr=new L,dg=new L,lp=new L,J1=new L,_3=new _e,j1=new Gt;function pg(i){return Math.max(i.dims.L,i.dims.span*.8)}function Q1(i,t,e,n,r){let s=e.spec,o=pg(s);if(lp.set(0,0,-1).applyQuaternion(t.q),J1.set(0,1,0).applyQuaternion(t.q),r.wheel&&(Yt.dist=Math.max(.35,Math.min(6,Yt.dist*Math.pow(1.12,r.wheel)))),i.near=Yt.mode==="cockpit"?.15:Math.max(.3,o*.02),Yt.mode==="cockpit"){let g=s.eye||y3(s);Dr.set(g[0],g[1],g[2]-s.cg*s.fuse.L).applyQuaternion(t.q).add(t.pos),i.position.copy(Dr),i.quaternion.copy(t.q),i.quaternion.multiply(_3.setFromEuler(new bn(Yt.lookPitch||0,Yt.lookYaw||0,0,"YXZ"))),Yt.lookYaw=(Yt.lookYaw||0)*Math.exp(-n*.8),Yt.lookPitch=(Yt.lookPitch||0)*Math.exp(-n*.8),(r.dx||r.dy)&&(Yt.lookYaw=Math.max(-2.2,Math.min(2.2,(Yt.lookYaw||0)-r.dx*.004)),Yt.lookPitch=Math.max(-.9,Math.min(.9,(Yt.lookPitch||0)-r.dy*.004))),i.updateProjectionMatrix(),Yt.init=!1;return}if(Yt.mode==="orbit"){Yt.yaw-=r.dx*.005,Yt.pitch=Math.max(-.2,Math.min(1.45,Yt.pitch+r.dy*.004));let g=(o*1.35+6)*Yt.dist;Dr.set(Math.sin(Yt.yaw)*Math.cos(Yt.pitch),Math.sin(Yt.pitch),Math.cos(Yt.yaw)*Math.cos(Yt.pitch)).multiplyScalar(g).add(t.pos),Dr.y=Math.max(Dr.y,Ds(Dr.x,Dr.z)+1.2),i.position.copy(Dr),i.lookAt(t.pos),i.updateProjectionMatrix(),Yt.init=!1;return}if(Yt.mode==="flyby"){let g=t.vel.length();if(!Yt.flyby||t.pos.distanceTo(Yt.flyby)>Math.max(900,g*9)||Yt.flyby&&Dr.copy(Yt.flyby).sub(t.pos).dot(t.vel)<-g*g*2.5){let m=g>5?t.vel.clone().normalize():lp.clone(),w=new L(-m.z,0,m.x).normalize();Yt.flyby=t.pos.clone().addScaledVector(m,Math.max(250,g*5)).addScaledVector(w,o*1.2+15).add(new L(0,o*.3+4,0)),Yt.flyby.y=Math.max(Yt.flyby.y,Ds(Yt.flyby.x,Yt.flyby.z)+2)}i.position.copy(Yt.flyby),i.lookAt(t.pos),i.fov=Math.max(12,Math.min(55,2*Math.atan(o*.9/i.position.distanceTo(t.pos))*180/Math.PI*2.2)),i.updateProjectionMatrix();return}i.fov=55;let a=(o*1.25+7)*Yt.dist,l=o*.26+2,c=dg.copy(lp);Math.hypot(c.x,c.z)>.2||c.set(0,0,-1);let u=c.normalize(),f=Dr.copy(t.pos).addScaledVector(u,-a).add(dg.set(0,l,0).applyAxisAngle(new L(0,1,0),0));f.y=Math.max(f.y,Ds(f.x,f.z)+1),Yt.init||(Yt.pos.copy(f),Yt.init=!0);let d=1-Math.exp(-n*6);Yt.pos.lerp(f,d);let p=dg.copy(Yt.pos).sub(t.pos),v=p.length();v>a*1.4&&Yt.pos.copy(t.pos).addScaledVector(p,a*1.4/v),i.position.copy(Yt.pos),Yt.look.copy(t.pos).addScaledVector(lp,o*.35).addScaledVector(J1,o*.05),j1.lookAt(i.position,Yt.look,new L(0,1,0)),i.quaternion.setFromRotationMatrix(j1),i.updateProjectionMatrix()}function y3(i){if(i.canopy)return[0,i.canopy.y+.15,(i.canopy.pilots||[(i.canopy.z0+i.canopy.z1)/2])[0]-.1];let t=i.fuse;return[-(t.W*.14),t.H*.26,t.L*(t.L>20?.055:.3)]}var Fs=document.createElement("canvas");Fs.id="hud";Fs.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5";document.body.appendChild(Fs);var B=Fs.getContext("2d"),Gn=0,Vn=0,uu=1;function iy(){uu=Math.min(2,devicePixelRatio||1),Gn=innerWidth,Vn=innerHeight,Fs.width=Gn*uu,Fs.height=Vn*uu}addEventListener("resize",iy);iy();var mn={visible:!0,map:!0,toast:"",toastT:0,toastKind:""};function ni(i,t="",e=3.5){mn.toast=i,mn.toastT=e,mn.toastKind=t}function gg(){B.setTransform(1,0,0,1,0,0),B.clearRect(0,0,Fs.width,Fs.height)}var rn="rgba(236,244,240,0.95)",Ki="rgba(236,244,240,0.62)",hp="#6ff0a8",Ei="#ffb547",_l="#ff5b4f",mg="rgba(12,20,26,0.34)",Ji=(i,t=600)=>`${t} ${i}px "Inter","Segoe UI",system-ui,sans-serif`,No=i=>`600 ${i}px "JetBrains Mono","SFMono-Regular",Consolas,monospace`;function ry(i,t){if(B.setTransform(uu,0,0,uu,0,0),B.clearRect(0,0,Gn,Vn),mn.toastT>0&&(mn.toastT-=t.dt),!mn.visible){ty();return}let e=Gn/2,n=Vn*.47,r=Math.min(Gn,Vn)/900,s=Vn/t.camera.fov*(t.mode==="cockpit",1);B.lineWidth=1.6*r,B.strokeStyle=rn,B.fillStyle=rn,B.textBaseline="middle";let o=i.pitchAngle*180/Math.PI,a=i.bank,l=t.mode==="cockpit";if(l){B.save(),B.translate(e,n),B.rotate(-a),B.beginPath(),B.rect(-Gn*.22,-Vn*.3,Gn*.44,Vn*.6),B.clip();for(let y=-90;y<=90;y+=5){let T=(o-y)*s;if(Math.abs(T)>Vn*.3)continue;let A=y===0?Gn*.2:y%10===0?70*r:34*r;B.strokeStyle=y===0?rn:Ki,B.setLineDash(y<0?[8*r,6*r]:[]),B.beginPath(),y===0?(B.moveTo(-A,T),B.lineTo(-40*r,T),B.moveTo(40*r,T),B.lineTo(A,T)):(B.moveTo(-A,T),B.lineTo(-18*r,T),B.moveTo(18*r,T),B.lineTo(A,T)),B.stroke(),y!==0&&y%10===0&&(B.setLineDash([]),B.font=Ji(11*r),B.fillStyle=Ki,B.textAlign="right",B.fillText(String(y),-A-6*r,T),B.textAlign="left",B.fillText(String(y),A+6*r,T))}if(B.setLineDash([]),B.restore(),B.strokeStyle=Ei,B.lineWidth=2.4*r,B.beginPath(),B.moveTo(e-52*r,n),B.lineTo(e-20*r,n),B.lineTo(e-10*r,n+10*r),B.moveTo(e+52*r,n),B.lineTo(e+20*r,n),B.lineTo(e+10*r,n+10*r),B.stroke(),B.beginPath(),B.arc(e,n,2.5*r,0,Math.PI*2),B.fillStyle=Ei,B.fill(),i.tas>15){let y=n+(o-i.gamma*180/Math.PI)*s,T=e+i.beta*180/Math.PI*s*.9;B.strokeStyle=hp,B.lineWidth=1.8*r,B.beginPath(),B.arc(T,y,7*r,0,Math.PI*2),B.moveTo(T-7*r,y),B.lineTo(T-18*r,y),B.moveTo(T+7*r,y),B.lineTo(T+18*r,y),B.moveTo(T,y-7*r),B.lineTo(T,y-14*r),B.stroke()}B.strokeStyle=Ki,B.lineWidth=1.4*r;let b=150*r;for(let y of[-60,-45,-30,-20,-10,0,10,20,30,45,60]){let T=y*Math.PI/180-Math.PI/2,A=y%30===0?12*r:7*r;B.beginPath(),B.moveTo(e+Math.cos(T)*b,n-20*r+Math.sin(T)*b),B.lineTo(e+Math.cos(T)*(b+A),n-20*r+Math.sin(T)*(b+A)),B.stroke()}let S=-a-Math.PI/2;B.fillStyle=Math.abs(a)>1.05?Ei:rn,B.beginPath(),B.moveTo(e+Math.cos(S)*(b-2*r),n-20*r+Math.sin(S)*(b-2*r)),B.lineTo(e+Math.cos(S-.04)*(b-13*r),n-20*r+Math.sin(S-.04)*(b-13*r)),B.lineTo(e+Math.cos(S+.04)*(b-13*r),n-20*r+Math.sin(S+.04)*(b-13*r)),B.fill()}let c=i.ias*1.94384,h=i.pos.y*3.28084,u=i.vs*196.85,f=c<i.perf.Vs*1.94384*1.1&&!i.grounded?Ei:i.ias>i.perf.Vne?_l:rn;if(l)ey(Gn*.5-330*r,n,r,c,10,"IAS KT",f,!0,[i.perf.Vs*1.94384,i.perf.Vne*1.94384]),ey(Gn*.5+330*r,n,r,h,100,"ALT FT",rn,!1),B.font=Ji(11*r),B.fillStyle=Ki,B.textAlign="center",B.fillText(`GS ${Math.round(i.groundSpeed*1.94384)}   M ${i.mach.toFixed(2)}`,Gn*.5-330*r,n+150*r),B.fillText(`RA ${Math.max(0,Math.round(i.agl*3.28084))} FT   ${Math.round(i.pos.y)} M`,Gn*.5+330*r,n+150*r),B.textAlign="left",B.font=No(12*r),B.fillStyle=Math.abs(u)>3e3?Ei:rn,B.fillText(`${u>=0?"\u25B2":"\u25BC"} ${Math.abs(Math.round(u/10)*10)} FPM`,Gn*.5+290*r,n-150*r);else{let b=[["IAS KT",String(Math.round(c)),f],["ALT FT",String(Math.round(h)),rn],["V/S FPM",(u>=0?"+":"\u2212")+Math.abs(Math.round(u/10)*10),Math.abs(u)>3e3?Ei:rn],["GS KT",String(Math.round(i.groundSpeed*1.94384)),rn],["RA FT",String(Math.max(0,Math.round(i.agl*3.28084))),i.agl<60&&!i.grounded?Ei:rn]],S=84*r,y=S*b.length,T=e-y/2,A=Vn-62*r;B.fillStyle="rgba(12,20,26,0.34)",Ns(T,A,y,44*r,10*r),B.fill(),b.forEach(([P,N,U],D)=>{let O=T+S*(D+.5);B.textAlign="center",B.font=Ji(9.5*r,700),B.fillStyle=Ki,B.fillText(P,O,A+13*r),B.font=No(16*r),B.fillStyle=U,B.fillText(N,O,A+30*r)})}let d=i.headingDeg;B.save(),B.beginPath(),B.rect(e-170*r,16*r,340*r,40*r),B.clip(),B.strokeStyle=Ki,B.fillStyle=rn,B.font=Ji(12*r),B.textAlign="center";for(let b=Math.floor(d/5)*5-40;b<=d+40;b+=5){let S=e+(b-d)*4*r,y=(b%360+360)%360;B.beginPath(),B.moveTo(S,46*r),B.lineTo(S,(b%10===0?38:42)*r),B.stroke(),y%30===0&&B.fillText(y===0?"N":y===90?"E":y===180?"S":y===270?"W":String(y/10).padStart(2,"0"),S,27*r)}B.restore(),B.fillStyle=mg,Ns(e-26*r,50*r,52*r,20*r,4*r),B.fill(),B.fillStyle=rn,B.font=No(13*r),B.textAlign="center",B.fillText(String(Math.round((d%360+360)%360)).padStart(3,"0")+"\xB0",e,60*r);let p=18*r,v=Vn-118*r,g=372*r,m=100*r;B.fillStyle=mg,Ns(p,v,g,m,10*r),B.fill(),B.font=Ji(11*r,700),B.textAlign="left",B.fillStyle=Ki,B.fillText((t.spec.name+" \xB7 "+t.spec.like).toUpperCase(),p+14*r,v+16*r),ny(p+14*r,v+34*r,104*r,10*r,i.throttle,i.burner?"#ff8a3d":hp,"THR "+Math.round(i.throttle*100)+"%"+(i.burner?" AB":""),r),ny(p+14*r,v+58*r,104*r,10*r,i.rpm,rn,(i.isJet?"N1 ":"RPM ")+Math.round(i.rpm*100)+"%",r),B.font=No(12*r),B.fillStyle=rn;let w=i.flaps===0?"UP":i.flaps<1?"\xBD":"FULL",M=i.retractable?i.gearT<.02?"DOWN":i.gearT>.98?"UP":"TRANSIT":"FIXED",_=p+222*r;Do("FLAPS",w,_,v+34*r,r),Do("GEAR",M,_,v+52*r,r,M==="DOWN"||M==="FIXED"?hp:M==="TRANSIT"?Ei:rn),Do("G",i.g.toFixed(1),_,v+70*r,r,Math.abs(i.g)>i.perf.gMax*.9?_l:rn),Do("AOA",(i.alpha*180/Math.PI).toFixed(1)+"\xB0",_+70*r,v+70*r,r,i.stall?_l:rn),Do("ASSIST",i.assist?"ON":"OFF",p+14*r,v+84*r,r,i.assist?hp:Ei),Do("BRK",i.brake>0?"ON":i.spoiler>0?"SPD":"\u2014",p+110*r,v+84*r,r,i.brake>0||i.spoiler>0?Ei:rn),Do("CAM",t.mode.toUpperCase(),_,v+88*r,r);let x=[];i.stall&&x.push(["STALL",_l]),i.ias>i.perf.Vne&&x.push(["OVERSPEED",_l]),!i.grounded&&i.agl<150&&i.vs<-12&&i.agl/-i.vs<8&&x.push(["PULL UP",_l]),i.retractable&&i.gearT>.5&&!i.grounded&&i.agl<120&&i.vs<-1&&i.ias<i.perf.Vs*1.8&&x.push(["GEAR",Ei]),Math.abs(i.g)>i.perf.gMax*.9&&x.push(["G LIMIT",Ei]),x.forEach(([b,S],y)=>{((performance.now()/350|0)%2===0||S===Ei)&&(B.font=Ji(20*r,800),B.fillStyle=S,B.textAlign="center",B.fillText(b,e,l?n+115*r+y*26*r:Vn-86*r-y*26*r))}),t.paused&&(B.font=Ji(28*r,800),B.fillStyle=rn,B.textAlign="center",B.fillText("PAUSED",e,Vn*.3)),mn.map&&M3(Gn-138*r,Vn-138*r,118*r,i,r),ty()}function ty(){if(mn.toastT<=0||!mn.toast)return;let i=Math.min(Gn,Vn)/900,t=Math.min(1,mn.toastT*2);B.globalAlpha=t,B.font=Ji(16*i,700);let e=B.measureText(mn.toast).width;B.fillStyle=mn.toastKind==="bad"?"rgba(90,16,14,0.8)":mn.toastKind==="good"?"rgba(12,60,36,0.8)":mg,Ns(Gn/2-e/2-18*i,Vn*.16-18*i,e+36*i,36*i,18*i),B.fill(),B.fillStyle=rn,B.textAlign="center",B.textBaseline="middle",B.fillText(mn.toast,Gn/2,Vn*.16),B.globalAlpha=1}function ey(i,t,e,n,r,s,o,a,l){let c=240*e,h=66*e,u=5*e/r*10;B.save(),B.fillStyle="rgba(12,20,26,0.26)",Ns(i-h/2,t-c/2,h,c,8*e),B.fill(),B.beginPath(),B.rect(i-h/2,t-c/2,h,c),B.clip(),B.strokeStyle=Ki,B.fillStyle=Ki,B.font=Ji(11*e),B.textAlign=a?"right":"left";let f=Math.floor(n/r)*r;for(let d=f-r*8;d<=f+r*8;d+=r){let p=t-(d-n)*u,v=d%(r*2)===0;B.beginPath(),a?(B.moveTo(i+h/2,p),B.lineTo(i+h/2-(v?10:6)*e,p)):(B.moveTo(i-h/2,p),B.lineTo(i-h/2+(v?10:6)*e,p)),B.stroke(),v&&d>=0&&B.fillText(String(d),a?i+h/2-14*e:i-h/2+14*e,p)}if(l){B.fillStyle="rgba(255,91,79,0.55)";let d=t-(l[0]-n)*u;B.fillRect(a?i+h/2-4*e:i-h/2,d,4*e,c);let p=t-(l[1]-n)*u;B.fillRect(a?i+h/2-4*e:i-h/2,t-c,4*e,p-(t-c))}B.restore(),B.fillStyle="rgba(4,8,10,0.85)",Ns(i-h/2-4*e,t-14*e,h+8*e,28*e,5*e),B.fill(),B.strokeStyle=o,B.lineWidth=1.4*e,B.stroke(),B.fillStyle=o,B.font=No(16*e),B.textAlign="center",B.fillText(String(Math.round(n)),i,t+1*e),B.fillStyle=Ki,B.font=Ji(10*e,700),B.fillText(s,i,t-c/2-10*e)}function ny(i,t,e,n,r,s,o,a){B.fillStyle="rgba(255,255,255,0.12)",Ns(i,t-n/2,e,n,n/2),B.fill(),B.fillStyle=s,Ns(i,t-n/2,Math.max(n,e*Math.max(0,Math.min(1,r))),n,n/2),B.fill(),B.font=No(11*a),B.fillStyle=rn,B.textAlign="left",B.fillText(o,i+e+8*a,t)}function Do(i,t,e,n,r,s=rn){B.font=Ji(10*r,700),B.fillStyle=Ki,B.textAlign="left",B.fillText(i,e,n);let o=B.measureText(i+" ").width;B.font=No(12*r),B.fillStyle=s,B.fillText(t,e+o,n)}function Ns(i,t,e,n,r){B.beginPath(),B.roundRect(i,t,e,n,r)}function M3(i,t,e,n,r){let o=e/22e3,a=n.headingRad;B.save(),B.translate(i,t),B.beginPath(),B.arc(0,0,e,0,Math.PI*2),B.fillStyle="rgba(12,20,26,0.3)",B.fill(),B.clip(),B.rotate(-a);let l=(d,p)=>[(d-n.pos.x)*o,(p-n.pos.z)*o];B.beginPath();for(let d=0;d<=72;d++){let p=d/72*Math.PI*2,[v,g]=l(je.cx+Math.cos(p)*$i(p),je.cz+Math.sin(p)*$i(p));d?B.lineTo(v,g):B.moveTo(v,g)}B.fillStyle="rgba(200,200,190,0.22)",B.fill(),B.fillStyle="rgba(90,150,200,0.55)";for(let d of es){let[p,v]=l(d.x,d.z);B.beginPath(),B.arc(p,v,d.r*o,0,Math.PI*2),B.fill()}B.strokeStyle="rgba(90,150,200,0.7)",B.lineWidth=1.5*r,B.beginPath(),kn.pts.forEach(([d,p],v)=>{let[g,m]=l(d,p);v?B.lineTo(g,m):B.moveTo(g,m)}),B.stroke();let[c,h]=l(Qn.x0,Qn.z),[u,f]=l(Qn.x1,Qn.z);B.strokeStyle="#fff",B.lineWidth=3*r,B.beginPath(),B.moveTo(c,h),B.lineTo(u,f),B.stroke(),B.restore(),B.save(),B.translate(i,t),B.fillStyle=Ei,B.beginPath(),B.moveTo(0,-9*r),B.lineTo(6*r,7*r),B.lineTo(0,3*r),B.lineTo(-6*r,7*r),B.closePath(),B.fill(),B.strokeStyle="rgba(236,244,240,0.3)",B.lineWidth=1,B.beginPath(),B.arc(0,0,e,0,Math.PI*2),B.stroke(),B.fillStyle=Ki,B.font=Ji(10*r,700),B.textAlign="center",B.fillText("N",Math.sin(-a)*(e-10*r),-Math.cos(-a)*(e-10*r)),B.fillText("22 KM \xB7 N hides",0,e-10*r),B.restore()}var sy=document.getElementById("ui"),up=document.createElement("div");up.id="hangar";up.innerHTML=`
  <aside class="hg-list"><div class="hg-head"><span class="logo">TINY<b>\xB7</b>FLIGHT</span><span class="sub">Hangar</span></div><div id="hg-cards"></div></aside>
  <section class="hg-detail">
    <header><div class="hg-kicker" id="hg-kicker"></div><h1 id="hg-name"></h1><p id="hg-like"></p></header>
    <div class="hg-grid" id="hg-specs"></div>
    <h3>Workshop <span>internal upgrades \u2014 the airframe stays exactly as built</span></h3>
    <div id="hg-upg"></div>
    <div class="hg-reset"><button id="hg-resetupg" class="ghost">Reset upgrades</button></div>
  </section>
  <footer class="hg-bar">
    <label>Start <select id="hg-start"><option value="runway">Runway 09 threshold</option><option value="approach">Final approach, 3 km out</option><option value="cruise">In flight, 1500 m</option><option value="city">Over the city, 900 m</option></select></label>
    <label>Time <input id="hg-time" type="range" min="4" max="23.5" step="0.25"><span id="hg-timev"></span></label>
    <label>Weather <select id="hg-weather"><option value="clear">Clear</option><option value="few">Few clouds</option><option value="scattered" selected>Scattered</option><option value="broken">Broken</option><option value="overcast">Overcast</option></select></label>
    <button id="hg-fly" class="primary">Fly \u25B8</button>
    <span class="hint">\u2190/\u2192 choose aircraft \xB7 Enter to fly \xB7 H for controls</span>
  </footer>`;sy.appendChild(up);var In=i=>document.getElementById(i),Oe={sel:0,onSelect:null,onFly:null,onTime:null,onWeather:null,start:"runway",weather:"scattered"},ii=(i,t=0)=>i.toLocaleString("en-US",{maximumFractionDigits:t,minimumFractionDigits:t});function oy(){In("hg-cards").innerHTML=gi.map((i,t)=>`<button class="hg-card${t===Oe.sel?" on":""}" data-i="${t}"><b>${i.name}</b><span>${i.role}</span><em>${ii(i.dims.L,1)} m \xB7 ${ii(i.dims.span,1)} m span</em></button>`).join("");for(let i of In("hg-cards").querySelectorAll(".hg-card"))i.onclick=()=>fu(+i.dataset.i)}function fp(){let i=gi[Oe.sel],t=Ps(i.id),e=cu(i,t),n=cu(i,Object.fromEntries(au.map(o=>[o.id,0])));In("hg-kicker").textContent=i.role,In("hg-name").textContent=i.name,In("hg-like").textContent=i.like+" \u2014 built at true scale";let r=(o,a,l=0,c=1)=>{let h=o-a;return Math.abs(h)<Math.pow(10,-l)/2?"":`<i class="${h*c>0?"up":"dn"}">${h>0?"+":""}${ii(h,l)}</i>`},s=[["Length",ii(i.dims.L,2)+" m"],["Wingspan",ii(i.dims.span,2)+" m"],["Height",ii(i.dims.H,2)+" m"],["Wing area",ii(i.perf.S,1)+" m\xB2"],["Mass",ii(e.mass)+" kg"+r(e.mass,n.mass,0,-1)],[i.perf.prop?"Power":"Thrust",i.perf.prop?`${i.perf.engines} \xD7 ${ii(i.perf.power/745.7)} hp`:`${i.perf.engines} \xD7 ${ii(i.perf.thrust/1e3,1)} kN`],["Top speed (SL)",ii(e.vmax*1.94384)+" kt"+r(e.vmax*1.94384,n.vmax*1.94384)],["Stall speed",ii(e.vs*1.94384)+" kt"+r(e.vs*1.94384,n.vs*1.94384,0,-1)],["Climb rate",ii(e.climb*196.85)+" fpm"+r(e.climb*196.85,n.climb*196.85)],["Thrust / weight",ii(e.tw,2)+r(e.tw,n.tw,2)],["Roll rate",ii(e.roll)+" \xB0/s"+r(e.roll,n.roll)],["G limit","+"+ii(e.gMax,1)+" g"+r(e.gMax,n.gMax,1)]];e.glide&&s.push(["Glide ratio","1 : "+e.glide]),In("hg-specs").innerHTML=s.map(([o,a])=>`<div><span>${o}</span><b>${a}</b></div>`).join(""),In("hg-upg").innerHTML=au.map(o=>`<div class="upg"><div class="upg-t"><b>${o.name}</b><span>${o.desc}</span></div>
    <div class="upg-c"><button data-k="${o.id}" data-d="-1">\u2212</button><span class="pips">${[1,2,3,4,5].map(a=>`<i class="${a<=t[o.id]?"on":""}"></i>`).join("")}</span><button data-k="${o.id}" data-d="1">+</button><em>${o.unit}</em></div></div>`).join("");for(let o of In("hg-upg").querySelectorAll("button"))o.onclick=()=>{let a=Ps(i.id)[o.dataset.k];ug(i.id,o.dataset.k,a+ +o.dataset.d),fp()}}function fu(i){Oe.sel=(i+gi.length)%gi.length,oy(),fp(),Oe.onSelect&&Oe.onSelect(gi[Oe.sel])}function xg(i,t){up.style.display=i?"":"none",i&&(In("hg-time").value=t,In("hg-timev").textContent=ay(t),oy(),fp())}var ay=i=>`${String(Math.floor(i)).padStart(2,"0")}:${String(Math.round(i%1*60)).padStart(2,"0")}`;In("hg-time").oninput=()=>{let i=+In("hg-time").value;In("hg-timev").textContent=ay(i),Oe.onTime&&Oe.onTime(i)};In("hg-start").onchange=()=>{Oe.start=In("hg-start").value};In("hg-weather").onchange=()=>{Oe.weather=In("hg-weather").value,Oe.onWeather&&Oe.onWeather(Oe.weather)};In("hg-fly").onclick=()=>Oe.onFly&&Oe.onFly();In("hg-resetupg").onclick=()=>{let i=gi[Oe.sel];for(let t of au)ug(i.id,t.id,0);fp()};var yl=document.createElement("div");yl.id="help";yl.style.display="none";yl.innerHTML=`<div class="help-card"><h2>Controls</h2><table>
<tr><td><kbd>\u2191</kbd> <kbd>\u2193</kbd></td><td>Pitch: nose up / nose down (<kbd>I</kbd> inverts)</td></tr>
<tr><td><kbd>\u2190</kbd></td><td>Bank / steer <b>right</b> (swapped, as requested)</td></tr>
<tr><td><kbd>\u2192</kbd></td><td>Bank / steer <b>left</b></td></tr>
<tr><td><kbd>Space</kbd></td><td>Throttle up (accelerate) \u2014 the lever stays where you leave it</td></tr>
<tr><td><kbd>Shift</kbd></td><td>Throttle down \xB7 wheel brakes on the ground \xB7 speed brakes in the air at idle</td></tr>
<tr><td><kbd>F</kbd> / <kbd>G</kbd></td><td>Flaps (up \xB7 half \xB7 full) / landing gear</td></tr>
<tr><td><kbd>A</kbd></td><td>Flight assist on/off (auto-level, turn coordination, stall and g protection)</td></tr>
<tr><td><kbd>C</kbd> \xB7 mouse</td><td>Camera: chase \xB7 cockpit \xB7 orbit \xB7 fly-by \u2014 drag to look, wheel to zoom</td></tr>
<tr><td><kbd>T</kbd> / <kbd>Y</kbd> \xB7 <kbd>W</kbd></td><td>Time of day +1 h / \u22121 h \xB7 cycle the weather</td></tr>
<tr><td><kbd>P</kbd> <kbd>M</kbd> <kbd>V</kbd> <kbd>N</kbd></td><td>Pause \xB7 mute \xB7 hide HUD \xB7 hide map</td></tr>
<tr><td><kbd>R</kbd> / <kbd>Esc</kbd></td><td>Restart / back to the hangar</td></tr></table>
<p>Take-off: full throttle (hold Space), keep straight, gently pull \u2191 at rotation speed. Landing: flaps full, gear down, about 3\xB0 glide path \u2014 the PAPI lights show four whites when high, two red + two white on slope.</p><p class="close">H to close</p></div>`;sy.appendChild(yl);function dp(i){yl.style.display=i??yl.style.display==="none"?"":"none"}var Ve=null,_r=null,du=null,vg=!1;function b3(i){let t=i.createBuffer(1,i.sampleRate*2,i.sampleRate),e=t.getChannelData(0);for(let n=0;n<e.length;n++)e[n]=Math.random()*2-1;return t}function ly(){if(Ve)return;let i=window.AudioContext||window.webkitAudioContext;if(!i)return;try{Ve=new i}catch{Ve=null;return}_r=Ve.createGain(),_r.gain.value=vg?0:.5,_r.connect(Ve.destination);let t=b3(Ve),e=()=>{let w=Ve.createBufferSource();return w.buffer=t,w.loop=!0,w.start(),w},n=Ve.createOscillator(),r=Ve.createOscillator();n.type="sawtooth",r.type="square";let s=Ve.createBiquadFilter();s.type="lowpass",s.frequency.value=600,s.Q.value=2;let o=Ve.createGain();o.gain.value=0,n.connect(s),r.connect(s),s.connect(o),o.connect(_r),n.start(),r.start();let a=e(),l=Ve.createBiquadFilter();l.type="bandpass",l.Q.value=6;let c=Ve.createGain();c.gain.value=0,a.connect(l),l.connect(c),c.connect(_r);let h=e(),u=Ve.createBiquadFilter();u.type="lowpass",u.frequency.value=300;let f=Ve.createGain();f.gain.value=0,h.connect(u),u.connect(f),f.connect(_r);let d=e(),p=Ve.createBiquadFilter();p.type="bandpass",p.Q.value=.7;let v=Ve.createGain();v.gain.value=0,d.connect(p),p.connect(v),v.connect(_r);let g=Ve.createOscillator();g.type="square",g.frequency.value=520;let m=Ve.createGain();m.gain.value=0,g.connect(m),m.connect(_r),g.start(),du={e1:n,e2:r,eLP:s,eG:o,jBP:l,jG:c,rLP:u,rG:f,wBP:p,wG:v,hG:m,nb:t}}addEventListener("keydown",ly);addEventListener("pointerdown",ly);function cy(i){vg=i,_r&&(_r.gain.value=i?0:.5)}function _g(){return vg}function hy(i,t,e){if(!Ve||!du)return;let n=Ve.currentTime,r=du,s=.08;if(!i||i.crashed){for(let l of[r.eG,r.jG,r.rG,r.wG,r.hG])l.gain.setTargetAtTime(0,n,.2);return}let o=e?.8:Math.max(.15,Math.min(1,40/Math.max(8,t)));if(i.isJet)r.eG.gain.setTargetAtTime(0,n,s),r.jBP.frequency.setTargetAtTime(900+i.rpm*3600,n,s),r.jG.gain.setTargetAtTime((.02+i.rpm*.12)*o,n,s),r.rLP.frequency.setTargetAtTime(160+i.rpm*500+(i.burner?400:0),n,s),r.rG.gain.setTargetAtTime((.05+i.rpm*.45+(i.burner?.4:0))*o,n,s);else{let l=22+i.rpm*70*(i.spec.engines[0].type==="turboprop"?1.4:1);r.e1.frequency.setTargetAtTime(l,n,s),r.e2.frequency.setTargetAtTime(l*.501,n,s),r.eLP.frequency.setTargetAtTime(300+i.rpm*1400,n,s),r.eG.gain.setTargetAtTime((i.spec.perf.glider&&i.rpm<.02?0:.05+i.rpm*.22)*o,n,s),r.jG.gain.setTargetAtTime(i.spec.engines[0].type==="turboprop"?(.02+i.rpm*.05)*o:0,n,s),r.jBP.frequency.setTargetAtTime(2400+i.rpm*1800,n,s),r.rG.gain.setTargetAtTime(0,n,s)}let a=i.tas;r.wBP.frequency.setTargetAtTime(300+a*12,n,s),r.wG.gain.setTargetAtTime(Math.min(.5,a*a/6e4)*(e?.6:1),n,s),r.hG.gain.setTargetAtTime(i.stall&&(n*4|0)%2===0?.08:0,n,.02)}function uy(){if(!Ve||!du)return;let i=Ve.createBufferSource();i.buffer=du.nb;let t=Ve.createBiquadFilter();t.type="bandpass",t.frequency.value=1800,t.Q.value=3;let e=Ve.createGain();e.gain.setValueAtTime(.25,Ve.currentTime),e.gain.exponentialRampToValueAtTime(.001,Ve.currentTime+.35),i.connect(t),t.connect(e),e.connect(_r),i.start(),i.stop(Ve.currentTime+.4)}var S3=()=>new Promise(i=>requestAnimationFrame(()=>i()));async function Ti(i,t,e){return Vh("loadstep").textContent=i,Vh("loadbar").style.width=(t*100).toFixed(0)+"%",await S3(),e()}var $t={mode:"boot",ac:null,P:null,paused:!1,orbit:0,crashShown:!1,tdShown:null,display:new L(300,0,-505)};function yg(i,t,e,n){let r=gi.find(l=>l.id===i),s=rp(r,{lights:!1,parked:!0}),o=Math.min(...s.gearPoints.map(l=>l.y));s.root.position.set(t,.1-o,e),s.root.rotation.y=n,s.root.updateMatrixWorld(!0);let a=new Map;s.root.traverse(l=>{if(!l.isMesh||!l.visible||l.material.transparent)return;let c=l.geometry.index?l.geometry.toNonIndexed():l.geometry.clone();for(let h of Object.keys(c.attributes))["position","normal","uv"].includes(h)||c.deleteAttribute(h);c.attributes.uv||c.setAttribute("uv",new ct(new Float32Array(c.attributes.position.count*2),2)),c.applyMatrix4(l.matrixWorld),a.has(l.material)||a.set(l.material,[]),a.get(l.material).push(c)});for(let[l,c]of a){let h=A_(c);if(!h)continue;let u=new It(h,l);u.castShadow=!0,u.receiveShadow=!0,u.matrixAutoUpdate=!1,u.name="parked-"+i,ge.add(u)}Si.boxes.push({x:t,z:e,w:r.dims.span*.9,d:r.dims.L*.9,h:r.dims.H*.8})}async function w3(){Wh(!0),await Ti("clouds",.03,()=>$_()),await Ti("terrain heights",.06,()=>o1()),await Ti("land cover and roads",.18,()=>i1(f1)),await Ti("ground",.3,()=>u1()),await Ti("lakes and river",.36,()=>I1()),await Ti("roads",.42,()=>d1()),await Ti("city",.52,()=>T1()),await Ti("airport",.6,()=>R1()),await Ti("villages and farms",.66,()=>N1()),await Ti("traffic",.7,()=>{$t.traffic=p1(Je.streets)}),await Ti("parked aircraft",.76,()=>{let i=[["atlas",1],["heron",2],["atlas",3],["comet",5],["titan",7]];for(let[t,e]of i)yg(t,nu[e],-545+gi.find(n=>n.id===t).dims.L*.45,0);yg("skylark",470,-520,Math.PI*.85),yg("kestrel",440,-505,Math.PI*.8)}),await Ti("instancing",.84,()=>M1()),await Ti("sky",.9,()=>jh(!0)),await Ti("warming up shaders",.96,async()=>{ce.position.set(300,30,-420),ce.lookAt(300,0,-505),Yd(ce.position,-1),ep(ce.position,-1),A0()}),Vh("loading").remove(),Z1(fe.domElement),Sg(),requestAnimationFrame(gy)}function bg(i){$t.ac&&ge.remove($t.ac.root);let t=rp(i),e=Math.min(...t.gearPoints.map(n=>n.y));t.root.position.set($t.display.x,.1-e,$t.display.z),t.root.rotation.y=-Math.PI*.2,ge.add(t.root),$t.ac=t,$t.P=null,hg(t,{roll:0,pitch:0,yaw:0,flaps:0,throttle:0,rpm:0,gearT:0,steer:0},.016)}function Sg(){$t.mode="hangar",$t.P=null,gg(),xg(!0,Zt.time),dp(!1),bg(gi[Oe.sel])}Oe.onSelect=i=>{$t.mode==="hangar"&&bg(i)};Oe.onTime=i=>{Zt.time=i,jh(!0)};Oe.onFly=()=>wg();Oe.onWeather=i=>{Ge.coverage=$h[i]};function E3(){let i=Oe.start,t=gi[Oe.sel];return i==="approach"?{x:Qn.x0-3e3,z:0,heading:90,alt:3e3*Math.tan(3*Math.PI/180)+15,speed:t.perf.Vs*Math.sqrt(t.perf.clmax/(t.perf.clmax+.65))*1.3,approach:!0}:i==="cruise"?{x:-6e3,z:3e3,heading:70,alt:1500,speed:Math.min(t.perf.Vcruise,t.perf.Vne*.8)}:i==="city"?{x:je.cx-9e3,z:je.cz+2500,heading:80,alt:900,speed:Math.min(t.perf.Vcruise,t.perf.Vne*.8)}:{x:Qn.x0+30+t.dims.L*.5,z:0,heading:90,alt:0}}function wg(){let i=gi[Oe.sel];(!$t.ac||$t.ac.spec!==i)&&bg(i);let t=$t.ac,e=sp(i,Ps(i.id),t.gearPoints),n=E3();op(e,n),n.approach&&(e.flaps=e.flapsT=1,e.gearDown=!0,e.gearT=0,e.throttle=e.rpm=e.isJet?.45:.4),e.assist=$t.assist??!0,$t.P=e,$t.mode="fly",$t.crashShown=!1,$t.tdShown=null,$t.paused=!1,$t.start=n,Yt.init=!1,Yt.flyby=null,xg(!1),dp(!1),t.root.rotation.set(0,0,0),ni(`${i.name} \u2014 ${n.alt?"airborne":"runway 09, cleared for take-off"} \xB7 H for controls`,"",4)}function T3(){if($t.mode!=="fly")return;let i=gi[Oe.sel],t=sp(i,Ps(i.id),$t.ac.gearPoints);op(t,$t.start),$t.start.approach&&(t.flaps=t.flapsT=1,t.throttle=t.rpm=t.isJet?.45:.4),t.assist=$t.P?$t.P.assist:!0,$t.P=t,$t.crashShown=!1,Yt.init=!1,Yt.flyby=null}var fy=new L,dy=new L,Ml={lastHit:"",hit(i){let t=i.spec.dims.span/2;dy.set(t,0,0).applyQuaternion(i.q).add(i.pos),fy.set(-t,0,0).applyQuaternion(i.q).add(i.pos);for(let e of[i.pos,fy,dy]){if(Je.hit(e.x,e.y,e.z))return Ml.lastHit="flew into a building",!0;if(Si.hit(e.x,e.y,e.z))return Ml.lastHit="hit an airport building",!0;if(Lr.hit(e.x,e.y,e.z))return Ml.lastHit="hit a building",!0}return i.agl<1.2&&!iu(i.pos.x,i.pos.z)&&Ao(i.pos.x,i.pos.z).surf===Ce.WATER?(Ml.lastHit="ditched in the water",!0):!1}};Y1(i=>{if(i==="KeyH"&&dp(),i==="KeyM"&&(cy(!_g()),ni(_g()?"Sound off":"Sound on")),i==="KeyW"){let e=Object.keys($h),n=(e.findIndex(r=>$h[r]===Ge.coverage)+1)%e.length;Ge.coverage=$h[e[n]],Oe.weather=e[n],ni("Weather: "+e[n])}if((i==="KeyT"||i==="KeyY")&&(Zt.time=((Zt.time+(i==="KeyT"?1:-1))%24+24)%24,jh(!0),ni("Time "+String(Math.floor(Zt.time)).padStart(2,"0")+":"+String(Math.round(Zt.time%1*60)).padStart(2,"0"))),$t.mode==="hangar"){i==="ArrowLeft"&&fu(Oe.sel-1),i==="ArrowRight"&&fu(Oe.sel+1),i==="Enter"&&wg();return}if($t.mode!=="fly")return;let t=$t.P;i==="Escape"&&Sg(),i==="KeyR"&&T3(),i==="KeyP"&&($t.paused=!$t.paused),i==="KeyV"&&(mn.visible=!mn.visible),i==="KeyN"&&(mn.map=!mn.map,ni(mn.map?"Map on":"Map off")),i==="KeyC"&&(Yt.mode=cp[(cp.indexOf(Yt.mode)+1)%cp.length],Yt.init=!1,Yt.flyby=null,ce.fov=55,ni("Camera: "+Yt.mode)),i==="KeyI"&&(hu.invert=!hu.invert,ni("Pitch "+(hu.invert?"inverted":"normal"))),!(!t||t.crashed)&&(i==="KeyA"&&(t.assist=!t.assist,$t.assist=t.assist,ni("Flight assist "+(t.assist?"ON":"OFF"))),i==="KeyF"&&(t.flaps=t.flaps===0?.5:t.flaps<1?1:0,ni("Flaps "+(t.flaps===0?"up":t.flaps<1?"half":"full"))),i==="KeyG"&&(t.retractable?t.grounded&&t.gearDown?ni("Gear stays down on the ground"):(t.gearDown=!t.gearDown,ni(t.gearDown?"Gear down":"Gear up")):ni("Fixed landing gear")))});var Fo=document.createElement("div");Fo.id="errbox";Fo.hidden=!0;Fo.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:60;max-width:min(680px,calc(100% - 32px));padding:10px 14px;border-radius:12px;background:rgba(90,16,14,.88);color:#fff;font:12px/1.4 system-ui,sans-serif;white-space:pre-wrap;pointer-events:none";document.body.appendChild(Fo);var Mg="",py=0;function pp(i){let t=String(i&&(i.stack||i.message)||i).split(`
`).slice(0,3).join(`
`);console.error(i),t!==Mg&&(Mg=t,Fo.textContent=`Something went wrong \u2014 the simulator keeps running.
`+t,Fo.hidden=!1,clearTimeout(py),py=setTimeout(()=>{Fo.hidden=!0,Mg=""},12e3))}addEventListener("error",i=>pp(i.error||i.message));addEventListener("unhandledrejection",i=>pp(i.reason));fe.domElement.addEventListener("webglcontextlost",i=>{i.preventDefault(),pp("The graphics card reset the 3D view (WebGL context lost). Reloading\u2026"),setTimeout(()=>location.reload(),2500)});var my=performance.now();function gy(i){requestAnimationFrame(gy);try{A3(i)}catch(t){pp(t)}}function A3(i){let t=i-my,e=Math.max(0,Math.min(t/1e3,.05));my=i;let n=K1();if($t.mode==="free"&&$t.freeCam){let r=$t.freeCam;ce.position.set(r.x,Math.max(r.y,Ie(r.x,r.z)+1),r.z),ce.rotation.set(r.pitch,r.yaw,0,"YXZ"),ce.fov=55,ce.near=.5,ce.updateProjectionMatrix(),gg()}else if($t.mode==="hangar"&&$t.ac){$t.orbit+=e*.12;let r=pg($t.ac.spec),s=r*1.25+8,o=$t.ac.root.position,a=$t.orbit+(n.dx||0)*0;Yt.yaw=a,ce.fov=45,ce.near=.3,ce.position.set(o.x+Math.sin(a)*s,Math.max(2,r*.22+1.5),o.z+Math.cos(a)*s),ce.lookAt(o.x,o.y+r*.03,o.z),ce.updateProjectionMatrix();for(let l of $t.ac.parts.props)l.spin.rotation.z+=e*.25}else if($t.mode==="fly"&&$t.P){let r=$t.P,s=$t.ac;if(!$t.paused&&!r.crashed){let a=$1();r.ctrl.pitch+=(a.pitch-r.ctrl.pitch)*Math.min(1,e*7),r.ctrl.roll+=(a.roll-r.ctrl.roll)*Math.min(1,e*7),r.steer+=(a.roll-r.steer)*Math.min(1,e*3),vl("Space")&&(r.throttle=Math.min(1,r.throttle+e*.55)),r.brake=0,r.spoiler=0,q1()&&(r.grounded?(r.brake=1,r.throttle=Math.max(0,r.throttle-e*.9)):r.throttle>.001?r.throttle=Math.max(0,r.throttle-e*.55):r.spoiler=1);let l=5;for(let c=0;c<l&&!r.crashed;c++)ap(r,e/l,Ml);if(r.touchdown&&$t.tdShown!==r.touchdown){$t.tdShown=r.touchdown;let c=r.touchdown.vs,h=c<.8?"butter!":c<1.6?"smooth":c<2.6?"firm":"hard";ni(`Touchdown ${c.toFixed(1)} m/s \xB7 ${Math.round(c*196.85)} fpm \u2014 ${h}${r.onRunway?"":" (off-runway)"}`,c<2.6?"good":"",4),uy()}}r.tailStrike&&$t.tailShown!==r.tailStrike&&($t.tailShown=r.tailStrike,ni("Tail strike! Less pitch on rotation and flare","bad",3)),r.crashed&&!$t.crashShown&&($t.crashShown=!0,ni("CRASH \u2014 "+r.crashed+".  R to restart \xB7 Esc for the hangar","bad",1e9)),s.root.position.copy(r.pos),s.root.quaternion.copy(r.q),hg(s,{roll:r.surf.roll,pitch:r.surf.pitch,yaw:r.surf.yaw,flaps:r.flapsT,throttle:r.throttle,rpm:$t.paused?0:r.rpm,gearT:r.gearT,steer:r.steer,groundSpeed:r.groundSpeed,cockpit:Yt.mode==="cockpit",engineOn:!r.crashed&&(!r.spec.perf.glider||r.rpm>.02)},$t.paused?0:e),Q1(ce,r,s,e,n);let o=Yt.mode==="cockpit";s.root.traverse(a=>{a.isMesh&&a.geometry.type==="CapsuleGeometry"&&(a.visible=!o)}),ry(r,{camera:ce,spec:s.spec,mode:Yt.mode,paused:$t.paused,dt:e}),hy($t.paused?null:r,ce.position.distanceTo(r.pos),o)}ce.updateMatrixWorld(),Yd(ce.position),b1(ce.position),ep(ce.position),e1(ce,fe),Q_($t.paused?0:e),Y_($t.paused?0:e),Je.night(Zt.night),A0(),F_(t,e,r=>G0(r))}window.SIM={THREE:tn,renderer:fe,scene:ge,camera:ce,quality:we,env:Zt,state:$t,updateSky:jh,updateTerrain:Yd,updateForest:ep,heightAt:Ie,csm:Ui,resize:Wh,clouds:Ge,city:Je,airport:Si,countryside:Lr,batchStats:Kd,forestStats:sg,LAND:xe,landClass:Ao,FLEET:gi,hangar:Oe,select:fu,fly:wg,enterHangar:Sg,cam:Yt,hud:mn,estimate:cu,stepFlight:ap,setShadowQuality:G0,dev:{createFlight:sp,spawn:op,stepFlight:ap,buildAircraft:rp,getUpgrades:Ps,world:Ml}};w3().catch(i=>{console.error(i),Vh("loaderr").textContent=String(i&&i.stack||i)});})();
