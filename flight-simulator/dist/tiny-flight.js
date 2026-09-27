/* Tiny Flight — bundled with three.js r186 (MIT). Cesium Air model: CesiumGS sample data (Apache-2.0). */
(()=>{var tv=Object.defineProperty;var ev=(r,t)=>{for(var e in t)tv(r,e,{get:t[e],enumerable:!0})};var yn={};ev(yn,{ACESFilmicToneMapping:()=>qr,AddEquation:()=>Xr,AddOperation:()=>_p,AdditiveAnimationBlendMode:()=>bf,AdditiveBlending:()=>Wr,AgXToneMapping:()=>Qa,AlphaFormat:()=>Mf,AlwaysCompare:()=>Pp,AlwaysDepth:()=>qo,AlwaysStencilFunc:()=>Ep,AmbientLight:()=>Wl,AnimationAction:()=>tc,AnimationClip:()=>kr,AnimationLoader:()=>Su,AnimationMixer:()=>Fu,AnimationObjectGroup:()=>Nu,AnimationUtils:()=>Mu,ArcCurve:()=>pl,ArrayCamera:()=>Kl,ArrowHelper:()=>sf,AttachedBindMode:()=>nu,Audio:()=>jl,AudioAnalyser:()=>Du,AudioContext:()=>Ya,AudioListener:()=>Iu,AudioLoader:()=>Cu,AxesHelper:()=>af,BackSide:()=>on,BasicDepthPacking:()=>Sp,BasicShadowMap:()=>cg,BatchedMesh:()=>al,BezierInterpolant:()=>Hl,Bone:()=>Ca,BooleanKeyframeTrack:()=>Xi,Box2:()=>ec,Box3:()=>$e,Box3Helper:()=>nf,BoxGeometry:()=>Xe,BoxHelper:()=>ef,BufferAttribute:()=>ae,BufferGeometry:()=>Dt,BufferGeometryLoader:()=>$l,ByteType:()=>_f,Cache:()=>Ei,Camera:()=>Cs,CameraHelper:()=>tf,CanvasTexture:()=>fi,CapsuleGeometry:()=>hl,CatmullRomCurve3:()=>bs,CineonToneMapping:()=>Ka,CircleGeometry:()=>ul,ClampToEdgeWrapping:()=>Un,Clock:()=>Gu,Color:()=>ct,ColorKeyframeTrack:()=>Ga,ColorManagement:()=>se,Compatibility:()=>Kg,CompressedArrayTexture:()=>_u,CompressedCubeTexture:()=>xu,CompressedTexture:()=>Ms,CompressedTextureLoader:()=>bu,ConeGeometry:()=>di,ConstantAlphaFactor:()=>pp,ConstantColorFactor:()=>fp,Controls:()=>lf,CubeCamera:()=>Jl,CubeDepthTexture:()=>cl,CubeReflectionMapping:()=>Li,CubeRefractionMapping:()=>mr,CubeTexture:()=>Or,CubeTextureLoader:()=>Eu,CubeUVReflectionMapping:()=>Ns,CubicBezierCurve:()=>La,CubicBezierCurve3:()=>ml,CubicInterpolant:()=>Bl,CullFaceBack:()=>uf,CullFaceFront:()=>Jd,CullFaceFrontBack:()=>lg,CullFaceNone:()=>$d,Curve:()=>Zn,CurvePath:()=>_l,CustomBlending:()=>jd,CustomToneMapping:()=>ja,CylinderGeometry:()=>pn,Cylindrical:()=>Wu,Data3DTexture:()=>ms,DataArrayTexture:()=>cr,DataTexture:()=>xn,DataTextureLoader:()=>wu,DataUtils:()=>au,DecrementStencilOp:()=>Rg,DecrementWrapStencilOp:()=>Pg,DefaultLoadingManager:()=>Fp,DepthFormat:()=>wi,DepthStencilFormat:()=>gr,DepthTexture:()=>Ci,DetachedBindMode:()=>xp,DirectionalLight:()=>Ps,DirectionalLightHelper:()=>Qu,DiscreteInterpolant:()=>zl,DodecahedronGeometry:()=>fl,DoubleSide:()=>Ii,DstAlphaFactor:()=>op,DstColorFactor:()=>cp,DynamicCopyUsage:()=>Xg,DynamicDrawUsage:()=>zg,DynamicReadUsage:()=>Gg,EdgesGeometry:()=>dl,EllipseCurve:()=>Ss,EqualCompare:()=>Ap,EqualDepth:()=>Zo,EqualStencilFunc:()=>Ng,EquirectangularReflectionMapping:()=>eo,EquirectangularRefractionMapping:()=>no,Euler:()=>Tn,EventDispatcher:()=>qn,ExternalTexture:()=>Ia,ExtrudeGeometry:()=>Ml,FileLoader:()=>pi,Float16BufferAttribute:()=>fu,Float32BufferAttribute:()=>ht,FloatType:()=>en,Fog:()=>xs,FogExp2:()=>tl,FramebufferTexture:()=>gu,FrontSide:()=>pr,Frustum:()=>Vi,FrustumArray:()=>sl,GLBufferAttribute:()=>Hu,GLSL1:()=>Yg,GLSL3:()=>Ef,GreaterCompare:()=>Rp,GreaterDepth:()=>Jo,GreaterEqualCompare:()=>kc,GreaterEqualDepth:()=>$o,GreaterEqualStencilFunc:()=>Bg,GreaterStencilFunc:()=>Ug,GridHelper:()=>Ku,Group:()=>ar,HTMLTexture:()=>vu,HalfFloatType:()=>sn,HemisphereLight:()=>As,HemisphereLightHelper:()=>Ju,IcosahedronGeometry:()=>fr,ImageBitmapLoader:()=>Ru,ImageLoader:()=>Gr,ImageUtils:()=>Qo,IncrementStencilOp:()=>Ag,IncrementWrapStencilOp:()=>Cg,InstancedBufferAttribute:()=>Yn,InstancedBufferGeometry:()=>Zl,InstancedInterleavedBuffer:()=>zu,InstancedMesh:()=>Ai,Int16BufferAttribute:()=>hu,Int32BufferAttribute:()=>uu,Int8BufferAttribute:()=>ou,IntType:()=>ic,InterleavedBuffer:()=>vs,InterleavedBufferAttribute:()=>Ur,Interpolant:()=>dr,InterpolateBezier:()=>iu,InterpolateDiscrete:()=>va,InterpolateLinear:()=>jo,InterpolateSmooth:()=>zo,InterpolationSamplingMode:()=>Jg,InterpolationSamplingType:()=>$g,InvertStencilOp:()=>Ig,KeepStencilOp:()=>Ho,KeyframeTrack:()=>Bn,LOD:()=>nl,LatheGeometry:()=>Sl,Layers:()=>gs,LessCompare:()=>Tp,LessDepth:()=>Yo,LessEqualCompare:()=>Hc,LessEqualDepth:()=>ds,LessEqualStencilFunc:()=>Fg,LessStencilFunc:()=>Dg,Light:()=>Pi,LightProbe:()=>ql,LightShadow:()=>Rs,Line:()=>Ri,Line3:()=>qu,LineBasicMaterial:()=>dn,LineCurve:()=>Da,LineCurve3:()=>gl,LineDashedMaterial:()=>Ol,LineLoop:()=>ol,LineSegments:()=>ti,LinearFilter:()=>ye,LinearInterpolant:()=>ka,LinearMipMapLinearFilter:()=>pg,LinearMipMapNearestFilter:()=>dg,LinearMipmapLinearFilter:()=>mn,LinearMipmapNearestFilter:()=>io,LinearSRGBColorSpace:()=>lr,LinearToneMapping:()=>$a,LinearTransfer:()=>Ma,Loader:()=>vn,LoaderUtils:()=>qa,LoadingManager:()=>Wa,LoopOnce:()=>vp,LoopPingPong:()=>Mp,LoopRepeat:()=>yp,MOUSE:()=>ag,Material:()=>rn,MaterialBlending:()=>hg,MaterialLoader:()=>Yl,MathUtils:()=>wf,Matrix2:()=>Xu,Matrix3:()=>Qt,Matrix4:()=>Gt,MaxEquation:()=>np,Mesh:()=>ne,MeshBasicMaterial:()=>On,MeshDepthMaterial:()=>za,MeshDistanceMaterial:()=>Ha,MeshLambertMaterial:()=>Fl,MeshMatcapMaterial:()=>Ul,MeshNormalMaterial:()=>Nl,MeshPhongMaterial:()=>Ll,MeshPhysicalMaterial:()=>Il,MeshStandardMaterial:()=>Ee,MeshToonMaterial:()=>Dl,MinEquation:()=>ep,MirroredRepeatWrapping:()=>xa,MixOperation:()=>gp,MultiplyBlending:()=>df,MultiplyOperation:()=>Za,NearestFilter:()=>Fe,NearestMipMapLinearFilter:()=>fg,NearestMipMapNearestFilter:()=>ug,NearestMipmapLinearFilter:()=>Fs,NearestMipmapNearestFilter:()=>gf,NeutralToneMapping:()=>to,NeverCompare:()=>wp,NeverDepth:()=>Xo,NeverStencilFunc:()=>Lg,NoBlending:()=>ni,NoColorSpace:()=>Je,NoNormalPacking:()=>Sg,NoToneMapping:()=>gi,NormalAnimationBlendMode:()=>zc,NormalBlending:()=>Ds,NormalGAPacking:()=>Eg,NormalRGPacking:()=>bg,NotEqualCompare:()=>Cp,NotEqualDepth:()=>Ko,NotEqualStencilFunc:()=>Og,NumberKeyframeTrack:()=>ws,Object3D:()=>_e,ObjectLoader:()=>Au,ObjectSpaceNormalMap:()=>bp,OctahedronGeometry:()=>Ba,OneFactor:()=>rp,OneMinusConstantAlphaFactor:()=>mp,OneMinusConstantColorFactor:()=>dp,OneMinusDstAlphaFactor:()=>lp,OneMinusDstColorFactor:()=>hp,OneMinusSrcAlphaFactor:()=>mf,OneMinusSrcColorFactor:()=>ap,OrthographicCamera:()=>mi,PCFShadowMap:()=>Vr,PCFSoftShadowMap:()=>Kd,PMREMGenerator:()=>Hs,Path:()=>Br,PerspectiveCamera:()=>Ge,Plane:()=>ci,PlaneGeometry:()=>ei,PlaneHelper:()=>rf,PointLight:()=>Vl,PointLightHelper:()=>$u,Points:()=>ys,PointsMaterial:()=>Pa,PolarGridHelper:()=>ju,PolyhedronGeometry:()=>ur,PositionalAudio:()=>Lu,PropertyBinding:()=>be,PropertyMixer:()=>Ql,QuadraticBezierCurve:()=>Na,QuadraticBezierCurve3:()=>Fa,Quaternion:()=>Ve,QuaternionKeyframeTrack:()=>Ts,QuaternionLinearInterpolant:()=>kl,R11_EAC_Format:()=>gc,RED_GREEN_RGTC2_Format:()=>ho,RED_RGTC1_Format:()=>Uc,REVISION:()=>Zd,RG11_EAC_Format:()=>co,RGBADepthPacking:()=>vg,RGBAFormat:()=>nn,RGBAIntegerFormat:()=>lc,RGBA_ASTC_10x10_Format:()=>Pc,RGBA_ASTC_10x5_Format:()=>Ac,RGBA_ASTC_10x6_Format:()=>Rc,RGBA_ASTC_10x8_Format:()=>Cc,RGBA_ASTC_12x10_Format:()=>Ic,RGBA_ASTC_12x12_Format:()=>Lc,RGBA_ASTC_4x4_Format:()=>vc,RGBA_ASTC_5x4_Format:()=>yc,RGBA_ASTC_5x5_Format:()=>Mc,RGBA_ASTC_6x5_Format:()=>Sc,RGBA_ASTC_6x6_Format:()=>bc,RGBA_ASTC_8x5_Format:()=>Ec,RGBA_ASTC_8x6_Format:()=>wc,RGBA_ASTC_8x8_Format:()=>Tc,RGBA_BPTC_Format:()=>Dc,RGBA_ETC2_EAC_Format:()=>mc,RGBA_PVRTC_2BPPV1_Format:()=>fc,RGBA_PVRTC_4BPPV1_Format:()=>uc,RGBA_S3TC_DXT1_Format:()=>ao,RGBA_S3TC_DXT3_Format:()=>oo,RGBA_S3TC_DXT5_Format:()=>lo,RGBDepthPacking:()=>yg,RGBFormat:()=>Sf,RGBIntegerFormat:()=>mg,RGB_BPTC_SIGNED_Format:()=>Nc,RGB_BPTC_UNSIGNED_Format:()=>Fc,RGB_ETC1_Format:()=>dc,RGB_ETC2_Format:()=>pc,RGB_PVRTC_2BPPV1_Format:()=>hc,RGB_PVRTC_4BPPV1_Format:()=>cc,RGB_S3TC_DXT1_Format:()=>so,RGDepthPacking:()=>Mg,RGFormat:()=>_r,RGIntegerFormat:()=>oc,RawShaderMaterial:()=>Hr,Ray:()=>hr,Raycaster:()=>ku,RectAreaLight:()=>Xl,RedFormat:()=>ac,RedIntegerFormat:()=>ro,ReinhardToneMapping:()=>Ja,RenderObjectRefreshType:()=>jg,RenderTarget:()=>Ea,RenderTarget3D:()=>Uu,RepeatWrapping:()=>Xn,ReplaceStencilOp:()=>Tg,ReverseSubtractEquation:()=>tp,RingGeometry:()=>bl,SIGNED_R11_EAC_Format:()=>_c,SIGNED_RED_GREEN_RGTC2_Format:()=>Bc,SIGNED_RED_RGTC1_Format:()=>Oc,SIGNED_RG11_EAC_Format:()=>xc,SRGBColorSpace:()=>De,SRGBTransfer:()=>pe,Scene:()=>Ti,ShaderChunk:()=>Yt,ShaderLib:()=>Di,ShaderMaterial:()=>Te,ShadowMaterial:()=>Pl,Shape:()=>zr,ShapeGeometry:()=>El,ShapePath:()=>of,ShapeUtils:()=>ui,ShortType:()=>xf,Skeleton:()=>rl,SkeletonHelper:()=>Zu,SkinnedMesh:()=>il,Source:()=>ru,Sphere:()=>tn,SphereGeometry:()=>Wi,Spherical:()=>Vu,SphericalHarmonics3:()=>Xa,SplineCurve:()=>Ua,SpotLight:()=>Gl,SpotLightHelper:()=>Yu,Sprite:()=>el,SpriteMaterial:()=>Ra,SrcAlphaFactor:()=>pf,SrcAlphaSaturateFactor:()=>up,SrcColorFactor:()=>sp,StaticCopyUsage:()=>Wg,StaticDrawUsage:()=>Gc,StaticReadUsage:()=>kg,StereoCamera:()=>Pu,StreamCopyUsage:()=>qg,StreamDrawUsage:()=>Hg,StreamReadUsage:()=>Vg,StringKeyframeTrack:()=>qi,SubtractEquation:()=>Qd,SubtractiveBlending:()=>ff,TOUCH:()=>og,TangentSpaceNormalMap:()=>Yi,TetrahedronGeometry:()=>wl,Texture:()=>We,TextureLoader:()=>Tu,TextureSource:()=>hi,TextureUtils:()=>cf,Timer:()=>Is,TimestampQuery:()=>Zg,TorusGeometry:()=>Tl,TorusKnotGeometry:()=>Al,Triangle:()=>bi,TriangleFanDrawMode:()=>xg,TriangleStripDrawMode:()=>_g,TrianglesDrawMode:()=>gg,TubeGeometry:()=>Rl,UVMapping:()=>nc,Uint16BufferAttribute:()=>Ta,Uint32BufferAttribute:()=>Aa,Uint8BufferAttribute:()=>lu,Uint8ClampedBufferAttribute:()=>cu,Uniform:()=>Ou,UniformsGroup:()=>Bu,UniformsLib:()=>At,UniformsUtils:()=>Zi,UnsignedByteType:()=>ln,UnsignedInt101111Type:()=>yf,UnsignedInt248Type:()=>Os,UnsignedInt5999Type:()=>vf,UnsignedIntType:()=>ii,UnsignedShort4444Type:()=>rc,UnsignedShort5551Type:()=>sc,UnsignedShortType:()=>Us,VSMShadowMap:()=>Ls,Vector2:()=>it,Vector3:()=>I,Vector4:()=>ce,VectorKeyframeTrack:()=>Va,VideoFrameTexture:()=>mu,VideoTexture:()=>ll,WebGL3DRenderTarget:()=>su,WebGLArrayRenderTarget:()=>wa,WebGLCoordinateSystem:()=>Wn,WebGLCubeRenderTarget:()=>qc,WebGLRenderTarget:()=>Ie,WebGLRenderer:()=>Yc,WebGLUtils:()=>G_,WebGPUCoordinateSystem:()=>Nr,WebXRController:()=>_s,WireframeGeometry:()=>Cl,WrapAroundEnding:()=>ya,ZeroCurvatureEnding:()=>Lr,ZeroFactor:()=>ip,ZeroSlopeEnding:()=>Dr,ZeroStencilOp:()=>wg,createCanvasElement:()=>Ip,error:()=>kt,getConsoleFunction:()=>e_,log:()=>ba,setConsoleFunction:()=>t_,warn:()=>Tt,warnOnce:()=>Gi});var Zd="186",ag={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2},og={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},$d=0,uf=1,Jd=2,lg=3,cg=0,Vr=1,Kd=2,Ls=3,pr=0,on=1,Ii=2,ni=0,Ds=1,Wr=2,ff=3,df=4,jd=5,hg=6,Xr=100,Qd=101,tp=102,ep=103,np=104,ip=200,rp=201,sp=202,ap=203,pf=204,mf=205,op=206,lp=207,cp=208,hp=209,up=210,fp=211,dp=212,pp=213,mp=214,Xo=0,qo=1,Yo=2,ds=3,Zo=4,$o=5,Jo=6,Ko=7,Za=0,gp=1,_p=2,gi=0,$a=1,Ja=2,Ka=3,qr=4,ja=5,Qa=6,to=7,nu="attached",xp="detached",nc=300,Li=301,mr=302,eo=303,no=304,Ns=306,Xn=1e3,Un=1001,xa=1002,Fe=1003,gf=1004,ug=1004,Fs=1005,fg=1005,ye=1006,io=1007,dg=1007,mn=1008,pg=1008,ln=1009,_f=1010,xf=1011,Us=1012,ic=1013,ii=1014,en=1015,sn=1016,rc=1017,sc=1018,Os=1020,vf=35902,yf=35899,Mf=1021,Sf=1022,nn=1023,wi=1026,gr=1027,ac=1028,ro=1029,_r=1030,oc=1031,mg=1032,lc=1033,so=33776,ao=33777,oo=33778,lo=33779,cc=35840,hc=35841,uc=35842,fc=35843,dc=36196,pc=37492,mc=37496,gc=37488,_c=37489,co=37490,xc=37491,vc=37808,yc=37809,Mc=37810,Sc=37811,bc=37812,Ec=37813,wc=37814,Tc=37815,Ac=37816,Rc=37817,Cc=37818,Pc=37819,Ic=37820,Lc=37821,Dc=36492,Nc=36494,Fc=36495,Uc=36283,Oc=36284,ho=36285,Bc=36286,vp=2200,yp=2201,Mp=2202,va=2300,jo=2301,zo=2302,iu=2303,Lr=2400,Dr=2401,ya=2402,zc=2500,bf=2501,gg=0,_g=1,xg=2,Sp=3200,vg=3201,yg=3202,Mg=3203,Yi=0,bp=1,Je="",De="srgb",lr="srgb-linear",Ma="linear",pe="srgb",Sg="",bg="rg",Eg="ga",wg=0,Ho=7680,Tg=7681,Ag=7682,Rg=7683,Cg=34055,Pg=34056,Ig=5386,Lg=512,Dg=513,Ng=514,Fg=515,Ug=516,Og=517,Bg=518,Ep=519,wp=512,Tp=513,Ap=514,Hc=515,Rp=516,Cp=517,kc=518,Pp=519,Gc=35044,zg=35048,Hg=35040,kg=35045,Gg=35049,Vg=35041,Wg=35046,Xg=35050,qg=35042,Yg="100",Ef="300 es",Wn=2e3,Nr=2001,Zg={COMPUTE:"compute",RENDER:"render"},$g={PERSPECTIVE:"perspective",LINEAR:"linear",FLAT:"flat"},Jg={NORMAL:"normal",CENTROID:"centroid",SAMPLE:"sample",FIRST:"first",EITHER:"either"},Kg={TEXTURE_COMPARE:"depthTextureCompare"},jg={NONE:0,SHARED:1,FULL:2};function nv(r){for(let t=r.length-1;t>=0;--t)if(r[t]>=65535)return!0;return!1}var iv={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};function ga(r,t){return new iv[r](t)}function Qg(r){return ArrayBuffer.isView(r)&&!(r instanceof DataView)}function Sa(r){return document.createElementNS("http://www.w3.org/1999/xhtml",r)}function Ip(){let r=Sa("canvas");return r.style.display="block",r}var $m={},Fr=null;function t_(r){Fr=r}function e_(){return Fr}function ba(...r){let t="THREE."+r.shift();Fr?Fr("log",t,...r):console.log(t,...r)}function n_(r){let t=r[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=r[1];e&&e.isStackTrace?r[0]+=" "+e.getLocation():r[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return r}function Tt(...r){r=n_(r);let t="THREE."+r.shift();if(Fr)Fr("warn",t,...r);else{let e=r[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...r)}}function kt(...r){r=n_(r);let t="THREE."+r.shift();if(Fr)Fr("error",t,...r);else{let e=r[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...r)}}function Gi(...r){let t=r.join(" ");t in $m||($m[t]=!0,Tt(...r))}function i_(r,t,e){return new Promise(function(n,i){function s(){switch(r.clientWaitSync(t,r.SYNC_FLUSH_COMMANDS_BIT,0)){case r.WAIT_FAILED:i();break;case r.TIMEOUT_EXPIRED:setTimeout(s,e);break;default:n()}}setTimeout(s,e)})}var r_={[Xo]:qo,[Yo]:Jo,[Zo]:Ko,[ds]:$o,[qo]:Xo,[Jo]:Yo,[Ko]:Zo,[$o]:ds},qn=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[t]===void 0&&(n[t]=[]),n[t].indexOf(e)===-1&&n[t].push(e)}hasEventListener(t,e){let n=this._listeners;return n===void 0?!1:n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){let n=this._listeners;if(n===void 0)return;let i=n[t];if(i!==void 0){let s=i.indexOf(e);s!==-1&&i.splice(s,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let n=e[t.type];if(n!==void 0){t.target=this;let i=n.slice(0);for(let s=0,a=i.length;s<a;s++)i[s].call(this,t);t.target=null}}},bn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Jm=1234567,fs=Math.PI/180,ps=180/Math.PI;function Qn(){let r=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(bn[r&255]+bn[r>>8&255]+bn[r>>16&255]+bn[r>>24&255]+"-"+bn[t&255]+bn[t>>8&255]+"-"+bn[t>>16&15|64]+bn[t>>24&255]+"-"+bn[e&63|128]+bn[e>>8&255]+"-"+bn[e>>16&255]+bn[e>>24&255]+bn[n&255]+bn[n>>8&255]+bn[n>>16&255]+bn[n>>24&255]).toLowerCase()}function Jt(r,t,e){return Math.max(t,Math.min(e,r))}function Lp(r,t){return(r%t+t)%t}function rv(r,t,e,n,i){return n+(r-t)*(i-n)/(e-t)}function sv(r,t,e){return r!==t?(e-r)/(t-r):0}function ko(r,t,e){return(1-e)*r+e*t}function av(r,t,e,n){return ko(r,t,1-Math.exp(-e*n))}function ov(r,t=1){return t-Math.abs(Lp(r,t*2)-t)}function lv(r,t,e){return r<=t?0:r>=e?1:(r=(r-t)/(e-t),r*r*(3-2*r))}function cv(r,t,e){return r<=t?0:r>=e?1:(r=(r-t)/(e-t),r*r*r*(r*(r*6-15)+10))}function hv(r,t){return r+Math.floor(Math.random()*(t-r+1))}function uv(r,t){return r+Math.random()*(t-r)}function fv(r){return r*(.5-Math.random())}function dv(r){r!==void 0&&(Jm=r);let t=Jm+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function pv(r){return r*fs}function mv(r){return r*ps}function gv(r){return r>0&&Number.isInteger(r)&&2**Math.round(Math.log2(r))===r}function _v(r){return Math.pow(2,Math.ceil(Math.log(r)/Math.LN2))}function xv(r){return Math.pow(2,Math.floor(Math.log(r)/Math.LN2))}function vv(r,t,e,n,i){let s=Math.cos,a=Math.sin,o=s(e/2),l=a(e/2),c=s((t+n)/2),h=a((t+n)/2),f=s((t-n)/2),u=a((t-n)/2),d=s((n-t)/2),p=a((n-t)/2);switch(i){case"XYX":r.set(o*h,l*f,l*u,o*c);break;case"YZY":r.set(l*u,o*h,l*f,o*c);break;case"ZXZ":r.set(l*f,l*u,o*h,o*c);break;case"XZX":r.set(o*h,l*p,l*d,o*c);break;case"YXY":r.set(l*d,o*h,l*p,o*c);break;case"ZYZ":r.set(l*p,l*d,o*h,o*c);break;default:Tt("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+i)}}function Fn(r,t){switch(t.constructor){case Float32Array:return r;case Uint32Array:return r/4294967295;case Uint16Array:return r/65535;case Uint8Array:case Uint8ClampedArray:return r/255;case Int32Array:return Math.max(r/2147483647,-1);case Int16Array:return Math.max(r/32767,-1);case Int8Array:return Math.max(r/127,-1);default:throw new Error("THREE.MathUtils: Invalid component type.")}}function ee(r,t){switch(t.constructor){case Float32Array:return r;case Uint32Array:return Math.round(r*4294967295);case Uint16Array:return Math.round(r*65535);case Uint8Array:case Uint8ClampedArray:return Math.round(r*255);case Int32Array:return Math.round(r*2147483647);case Int16Array:return Math.round(r*32767);case Int8Array:return Math.round(r*127);default:throw new Error("THREE.MathUtils: Invalid component type.")}}var wf={DEG2RAD:fs,RAD2DEG:ps,generateUUID:Qn,clamp:Jt,euclideanModulo:Lp,mapLinear:rv,inverseLerp:sv,lerp:ko,damp:av,pingpong:ov,smoothstep:lv,smootherstep:cv,randInt:hv,randFloat:uv,randFloatSpread:fv,seededRandom:dv,degToRad:pv,radToDeg:mv,isPowerOfTwo:gv,ceilPowerOfTwo:_v,floorPowerOfTwo:xv,setQuaternionFromProperEuler:vv,normalize:ee,denormalize:Fn},Bp=class Bp{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,n=this.y,i=t.elements;return this.x=i[0]*e+i[3]*n+i[6],this.y=i[1]*e+i[4]*n+i[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=Jt(this.x,t.x,e.x),this.y=Jt(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=Jt(this.x,t,e),this.y=Jt(this.y,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Jt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(Jt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let n=Math.cos(e),i=Math.sin(e),s=this.x-t.x,a=this.y-t.y;return this.x=s*n-a*i+t.x,this.y=s*i+a*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};Bp.prototype.isVector2=!0;var it=Bp,Ve=class{constructor(t=0,e=0,n=0,i=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=i}static slerpFlat(t,e,n,i,s,a,o){let l=n[i+0],c=n[i+1],h=n[i+2],f=n[i+3],u=s[a+0],d=s[a+1],p=s[a+2],v=s[a+3];if(f!==v||l!==u||c!==d||h!==p){let g=l*u+c*d+h*p+f*v;g<0&&(u=-u,d=-d,p=-p,v=-v,g=-g);let m=1-o;if(g<.9995){let E=Math.acos(g),x=Math.sin(E);m=Math.sin(m*E)/x,o=Math.sin(o*E)/x,l=l*m+u*o,c=c*m+d*o,h=h*m+p*o,f=f*m+v*o}else{l=l*m+u*o,c=c*m+d*o,h=h*m+p*o,f=f*m+v*o;let E=1/Math.sqrt(l*l+c*c+h*h+f*f);l*=E,c*=E,h*=E,f*=E}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=f}static multiplyQuaternionsFlat(t,e,n,i,s,a){let o=n[i],l=n[i+1],c=n[i+2],h=n[i+3],f=s[a],u=s[a+1],d=s[a+2],p=s[a+3];return t[e]=o*p+h*f+l*d-c*u,t[e+1]=l*p+h*u+c*f-o*d,t[e+2]=c*p+h*d+o*u-l*f,t[e+3]=h*p-o*f-l*u-c*d,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,i){return this._x=t,this._y=e,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let n=t._x,i=t._y,s=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(i/2),f=o(s/2),u=l(n/2),d=l(i/2),p=l(s/2);switch(a){case"XYZ":this._x=u*h*f+c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f-u*d*p;break;case"YXZ":this._x=u*h*f+c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f+u*d*p;break;case"ZXY":this._x=u*h*f-c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f-u*d*p;break;case"ZYX":this._x=u*h*f-c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f+u*d*p;break;case"YZX":this._x=u*h*f+c*d*p,this._y=c*d*f+u*h*p,this._z=c*h*p-u*d*f,this._w=c*h*f-u*d*p;break;case"XZY":this._x=u*h*f-c*d*p,this._y=c*d*f-u*h*p,this._z=c*h*p+u*d*f,this._w=c*h*f+u*d*p;break;default:Tt("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let n=e/2,i=Math.sin(n);return this._x=t.x*i,this._y=t.y*i,this._z=t.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,n=e[0],i=e[4],s=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],f=e[10],u=n+o+f;if(u>0){let d=.5/Math.sqrt(u+1);this._w=.25/d,this._x=(h-l)*d,this._y=(s-c)*d,this._z=(a-i)*d}else if(n>o&&n>f){let d=2*Math.sqrt(1+n-o-f);this._w=(h-l)/d,this._x=.25*d,this._y=(i+a)/d,this._z=(s+c)/d}else if(o>f){let d=2*Math.sqrt(1+o-n-f);this._w=(s-c)/d,this._x=(i+a)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+f-n-o);this._w=(a-i)/d,this._x=(s+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;return n<1e-8?(n=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=n):(this._x=0,this._y=-t.z,this._z=t.y,this._w=n)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(Jt(this.dot(t),-1,1)))}rotateTowards(t,e){let n=this.angleTo(t);if(n===0)return this;let i=Math.min(1,e/n);return this.slerp(t,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let n=t._x,i=t._y,s=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=n*h+a*o+i*c-s*l,this._y=i*h+a*l+s*o-n*c,this._z=s*h+a*c+n*l-i*o,this._w=a*h-n*o-i*l-s*c,this._onChangeCallback(),this}slerp(t,e){let n=t._x,i=t._y,s=t._z,a=t._w,o=this.dot(t);o<0&&(n=-n,i=-i,s=-s,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+n*e,this._y=this._y*l+i*e,this._z=this._z*l+s*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+n*e,this._y=this._y*l+i*e,this._z=this._z*l+s*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),s=Math.sqrt(n);return this.set(i*Math.sin(t),i*Math.cos(t),s*Math.sin(e),s*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},zp=class zp{constructor(t=0,e=0,n=0){this.x=t,this.y=e,this.z=n}set(t,e,n){return n===void 0&&(n=this.z),this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Km.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Km.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,n=this.y,i=this.z,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6]*i,this.y=s[1]*e+s[4]*n+s[7]*i,this.z=s[2]*e+s[5]*n+s[8]*i,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,n=this.y,i=this.z,s=t.elements,a=1/(s[3]*e+s[7]*n+s[11]*i+s[15]);return this.x=(s[0]*e+s[4]*n+s[8]*i+s[12])*a,this.y=(s[1]*e+s[5]*n+s[9]*i+s[13])*a,this.z=(s[2]*e+s[6]*n+s[10]*i+s[14])*a,this}applyQuaternion(t){let e=this.x,n=this.y,i=this.z,s=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*i-o*n),h=2*(o*e-s*i),f=2*(s*n-a*e);return this.x=e+l*c+a*f-o*h,this.y=n+l*h+o*c-s*f,this.z=i+l*f+s*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,n=this.y,i=this.z,s=t.elements;return this.x=s[0]*e+s[4]*n+s[8]*i,this.y=s[1]*e+s[5]*n+s[9]*i,this.z=s[2]*e+s[6]*n+s[10]*i,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=Jt(this.x,t.x,e.x),this.y=Jt(this.y,t.y,e.y),this.z=Jt(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=Jt(this.x,t,e),this.y=Jt(this.y,t,e),this.z=Jt(this.z,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Jt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let n=t.x,i=t.y,s=t.z,a=e.x,o=e.y,l=e.z;return this.x=i*l-s*o,this.y=s*a-n*l,this.z=n*o-i*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return td.copy(this).projectOnVector(t),this.sub(td)}reflect(t){return this.sub(td.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(Jt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y,i=this.z-t.z;return e*e+n*n+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){let i=Math.sin(e)*t;return this.x=i*Math.sin(n),this.y=Math.cos(e)*t,this.z=i*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),i=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=i,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,n=Math.sqrt(1-e*e);return this.x=n*Math.cos(t),this.y=e,this.z=n*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};zp.prototype.isVector3=!0;var I=zp,td=new I,Km=new Ve,Hp=class Hp{constructor(t,e,n,i,s,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,n,i,s,a,o,l,c)}set(t,e,n,i,s,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=i,h[2]=o,h[3]=e,h[4]=s,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,i=e.elements,s=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],f=n[7],u=n[2],d=n[5],p=n[8],v=i[0],g=i[3],m=i[6],E=i[1],x=i[4],_=i[7],y=i[2],S=i[5],w=i[8];return s[0]=a*v+o*E+l*y,s[3]=a*g+o*x+l*S,s[6]=a*m+o*_+l*w,s[1]=c*v+h*E+f*y,s[4]=c*g+h*x+f*S,s[7]=c*m+h*_+f*w,s[2]=u*v+d*E+p*y,s[5]=u*g+d*x+p*S,s[8]=u*m+d*_+p*w,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[1],i=t[2],s=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-n*s*h+n*o*l+i*s*c-i*a*l}invert(){let t=this.elements,e=t[0],n=t[1],i=t[2],s=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],f=h*a-o*c,u=o*l-h*s,d=c*s-a*l,p=e*f+n*u+i*d;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let v=1/p;return t[0]=f*v,t[1]=(i*c-h*n)*v,t[2]=(o*n-i*a)*v,t[3]=u*v,t[4]=(h*e-i*l)*v,t[5]=(i*s-o*e)*v,t[6]=d*v,t[7]=(n*l-c*e)*v,t[8]=(a*e-n*s)*v,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,i,s,a,o){let l=Math.cos(s),c=Math.sin(s);return this.set(n*l,n*c,-n*(l*a+c*o)+a+t,-i*c,i*l,-i*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return Gi("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(ed.makeScale(t,e)),this}rotate(t){return Gi("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(ed.makeRotation(-t)),this}translate(t,e){return Gi("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(ed.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,n=t.elements;for(let i=0;i<9;i++)if(e[i]!==n[i])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}};Hp.prototype.isMatrix3=!0;var Qt=Hp,ed=new Qt,jm=new Qt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Qm=new Qt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function yv(){let r={enabled:!0,workingColorSpace:lr,spaces:{},convert:function(i,s,a){return this.enabled===!1||s===a||!s||!a||(this.spaces[s].transfer===pe&&(i.r=or(i.r),i.g=or(i.g),i.b=or(i.b)),this.spaces[s].primaries!==this.spaces[a].primaries&&(i.applyMatrix3(this.spaces[s].toXYZ),i.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===pe&&(i.r=_a(i.r),i.g=_a(i.g),i.b=_a(i.b))),i},workingToColorSpace:function(i,s){return this.convert(i,this.workingColorSpace,s)},colorSpaceToWorking:function(i,s){return this.convert(i,s,this.workingColorSpace)},getPrimaries:function(i){return this.spaces[i].primaries},getTransfer:function(i){return i===Je?Ma:this.spaces[i].transfer},getToneMappingMode:function(i){return this.spaces[i].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(i,s=this.workingColorSpace){return i.fromArray(this.spaces[s].luminanceCoefficients)},define:function(i){Object.assign(this.spaces,i)},_getMatrix:function(i,s,a){return i.copy(this.spaces[s].toXYZ).multiply(this.spaces[a].fromXYZ)},_getDrawingBufferColorSpace:function(i){return this.spaces[i].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(i=this.workingColorSpace){return this.spaces[i].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(i,s){return Gi("ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),r.workingToColorSpace(i,s)},toWorkingColorSpace:function(i,s){return Gi("ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),r.colorSpaceToWorking(i,s)}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],n=[.3127,.329];return r.define({[lr]:{primaries:t,whitePoint:n,transfer:Ma,toXYZ:jm,fromXYZ:Qm,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:De},outputColorSpaceConfig:{drawingBufferColorSpace:De}},[De]:{primaries:t,whitePoint:n,transfer:pe,toXYZ:jm,fromXYZ:Qm,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:De}}}),r}var se=yv();function or(r){return r<.04045?r*.0773993808:Math.pow(r*.9478672986+.0521327014,2.4)}function _a(r){return r<.0031308?r*12.92:1.055*Math.pow(r,.41666)-.055}var Js,Qo=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let n;if(t instanceof HTMLCanvasElement)n=t;else{Js===void 0&&(Js=Sa("canvas")),Js.width=t.width,Js.height=t.height;let i=Js.getContext("2d");t instanceof ImageData?i.putImageData(t,0,0):i.drawImage(t,0,0,t.width,t.height),n=Js}return n.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=Sa("canvas");e.width=t.width,e.height=t.height;let n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);let i=n.getImageData(0,0,t.width,t.height),s=i.data;for(let a=0;a<s.length;a++)s[a]=or(s[a]/255)*255;return n.putImageData(i,0,0),e}else if(t.data){let e=t.data.slice(0);for(let n=0;n<e.length;n++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[n]=Math.floor(or(e[n]/255)*255):e[n]=or(e[n]);return{data:e,width:t.width,height:t.height}}else return Tt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Mv=0,hi=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Mv++}),this.uuid=Qn(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width,e.height,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let s;if(Array.isArray(i)){s=[];for(let a=0,o=i.length;a<o;a++)i[a].isDataTexture?s.push(nd(i[a].image)):s.push(nd(i[a]))}else s=nd(i);n.url=s}return e||(t.images[this.uuid]=n),n}};function nd(r){return typeof HTMLImageElement<"u"&&r instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&r instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&r instanceof ImageBitmap?Qo.getDataURL(r):r.data?{data:Array.from(r.data),width:r.width,height:r.height,type:r.data.constructor.name}:(Tt("Texture: Unable to serialize Texture."),{})}var ru=class extends hi{constructor(t=null){Gi('Source: "Source" has been renamed to "TextureSource". Please update your code to use "THREE.TextureSource" instead.'),super(t),this.isSource=!0}},Sv=0,id=new I,We=class r extends qn{constructor(t=r.DEFAULT_IMAGE,e=r.DEFAULT_MAPPING,n=Un,i=Un,s=ye,a=mn,o=nn,l=ln,c=r.DEFAULT_ANISOTROPY,h=Je){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Sv++}),this.uuid=Qn(),this.name="",this.source=new hi(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=s,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new it(0,0),this.repeat=new it(1,1),this.center=new it(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Qt,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.normalized=!1}get width(){return this.source.getSize(id).x}get height(){return this.source.getSize(id).y}get depth(){return this.source.getSize(id).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let n=t[e];if(n===void 0){Tt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let i=this[e];if(i===void 0){Tt(`Texture.setValues(): property '${e}' does not exist.`);continue}i&&n&&i.isVector2&&n.isVector2||i&&n&&i.isVector3&&n.isVector3||i&&n&&i.isMatrix3&&n.isMatrix3?i.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),e||(t.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==nc)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case Xn:t.x=t.x-Math.floor(t.x);break;case Un:t.x=t.x<0?0:1;break;case xa:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case Xn:t.y=t.y-Math.floor(t.y);break;case Un:t.y=t.y<0?0:1;break;case xa:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};We.DEFAULT_IMAGE=null;We.DEFAULT_MAPPING=nc;We.DEFAULT_ANISOTROPY=1;var kp=class kp{constructor(t=0,e=0,n=0,i=1){this.x=t,this.y=e,this.z=n,this.w=i}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,i){return this.x=t,this.y=e,this.z=n,this.w=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,n=this.y,i=this.z,s=this.w,a=t.elements;return this.x=a[0]*e+a[4]*n+a[8]*i+a[12]*s,this.y=a[1]*e+a[5]*n+a[9]*i+a[13]*s,this.z=a[2]*e+a[6]*n+a[10]*i+a[14]*s,this.w=a[3]*e+a[7]*n+a[11]*i+a[15]*s,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);let e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,n,i,s,l=t.elements,c=l[0],h=l[4],f=l[8],u=l[1],d=l[5],p=l[9],v=l[2],g=l[6],m=l[10];if(Math.abs(h-u)<.01&&Math.abs(f-v)<.01&&Math.abs(p-g)<.01){if(Math.abs(h+u)<.1&&Math.abs(f+v)<.1&&Math.abs(p+g)<.1&&Math.abs(c+d+m-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let x=(c+1)/2,_=(d+1)/2,y=(m+1)/2,S=(h+u)/4,w=(f+v)/4,b=(p+g)/4;return x>_&&x>y?x<.01?(n=0,i=.707106781,s=.707106781):(n=Math.sqrt(x),i=S/n,s=w/n):_>y?_<.01?(n=.707106781,i=0,s=.707106781):(i=Math.sqrt(_),n=S/i,s=b/i):y<.01?(n=.707106781,i=.707106781,s=0):(s=Math.sqrt(y),n=w/s,i=b/s),this.set(n,i,s,e),this}let E=Math.sqrt((g-p)*(g-p)+(f-v)*(f-v)+(u-h)*(u-h));return Math.abs(E)<.001&&(E=1),this.x=(g-p)/E,this.y=(f-v)/E,this.z=(u-h)/E,this.w=Math.acos((c+d+m-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=Jt(this.x,t.x,e.x),this.y=Jt(this.y,t.y,e.y),this.z=Jt(this.z,t.z,e.z),this.w=Jt(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=Jt(this.x,t,e),this.y=Jt(this.y,t,e),this.z=Jt(this.z,t,e),this.w=Jt(this.w,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Jt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};kp.prototype.isVector4=!0;var ce=kp,Ea=class extends qn{constructor(t=1,e=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:ye,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=n.depth,this.scissor=new ce(0,0,t,e),this.scissorTest=!1,this.viewport=new ce(0,0,t,e),this.textures=[];let i={width:t,height:e,depth:n.depth},s=new We(i),a=n.count;for(let o=0;o<a;o++)this.textures[o]=s.clone(),this.textures[o].isRenderTargetTexture=!0,this.textures[o].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:ye,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,n=1){if(this.width!==t||this.height!==e||this.depth!==n){this.width=t,this.height=e,this.depth=n;for(let i=0,s=this.textures.length;i<s;i++)this.textures[i].image.width=t,this.textures[i].image.height=e,this.textures[i].image.depth=n,this.textures[i].isData3DTexture!==!0&&(this.textures[i].isArrayTexture=this.textures[i].image.depth>1);this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,n=t.textures.length;e<n;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let i=Object.assign({},t.textures[e].image);this.textures[e].source=new hi(i)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},Ie=class extends Ea{constructor(t=1,e=1,n={}){super(t,e,n),this.isWebGLRenderTarget=!0}},cr=class extends We{constructor(t=null,e=1,n=1,i=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:i},this.magFilter=Fe,this.minFilter=Fe,this.wrapR=Un,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}},wa=class extends Ie{constructor(t=1,e=1,n=1,i={}){super(t,e,i),this.isWebGLArrayRenderTarget=!0,this.depth=n,this.texture=new cr(null,t,e,n),this._setTextureOptions(i),this.texture.isRenderTargetTexture=!0}},ms=class extends We{constructor(t=null,e=1,n=1,i=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:i},this.magFilter=Fe,this.minFilter=Fe,this.wrapR=Un,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}},su=class extends Ie{constructor(t=1,e=1,n=1,i={}){super(t,e,i),this.isWebGL3DRenderTarget=!0,this.depth=n,this.texture=new ms(null,t,e,n),this._setTextureOptions(i),this.texture.isRenderTargetTexture=!0}},hf=class hf{constructor(t,e,n,i,s,a,o,l,c,h,f,u,d,p,v,g){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,n,i,s,a,o,l,c,h,f,u,d,p,v,g)}set(t,e,n,i,s,a,o,l,c,h,f,u,d,p,v,g){let m=this.elements;return m[0]=t,m[4]=e,m[8]=n,m[12]=i,m[1]=s,m[5]=a,m[9]=o,m[13]=l,m[2]=c,m[6]=h,m[10]=f,m[14]=u,m[3]=d,m[7]=p,m[11]=v,m[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new hf().fromArray(this.elements)}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){let e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),n.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,n=t.elements,i=1/Ks.setFromMatrixColumn(t,0).length(),s=1/Ks.setFromMatrixColumn(t,1).length(),a=1/Ks.setFromMatrixColumn(t,2).length();return e[0]=n[0]*i,e[1]=n[1]*i,e[2]=n[2]*i,e[3]=0,e[4]=n[4]*s,e[5]=n[5]*s,e[6]=n[6]*s,e[7]=0,e[8]=n[8]*a,e[9]=n[9]*a,e[10]=n[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,n=t.x,i=t.y,s=t.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(i),c=Math.sin(i),h=Math.cos(s),f=Math.sin(s);if(t.order==="XYZ"){let u=a*h,d=a*f,p=o*h,v=o*f;e[0]=l*h,e[4]=-l*f,e[8]=c,e[1]=d+p*c,e[5]=u-v*c,e[9]=-o*l,e[2]=v-u*c,e[6]=p+d*c,e[10]=a*l}else if(t.order==="YXZ"){let u=l*h,d=l*f,p=c*h,v=c*f;e[0]=u+v*o,e[4]=p*o-d,e[8]=a*c,e[1]=a*f,e[5]=a*h,e[9]=-o,e[2]=d*o-p,e[6]=v+u*o,e[10]=a*l}else if(t.order==="ZXY"){let u=l*h,d=l*f,p=c*h,v=c*f;e[0]=u-v*o,e[4]=-a*f,e[8]=p+d*o,e[1]=d+p*o,e[5]=a*h,e[9]=v-u*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let u=a*h,d=a*f,p=o*h,v=o*f;e[0]=l*h,e[4]=p*c-d,e[8]=u*c+v,e[1]=l*f,e[5]=v*c+u,e[9]=d*c-p,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let u=a*l,d=a*c,p=o*l,v=o*c;e[0]=l*h,e[4]=v-u*f,e[8]=p*f+d,e[1]=f,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=d*f+p,e[10]=u-v*f}else if(t.order==="XZY"){let u=a*l,d=a*c,p=o*l,v=o*c;e[0]=l*h,e[4]=-f,e[8]=c*h,e[1]=u*f+v,e[5]=a*h,e[9]=d*f-p,e[2]=p*f-d,e[6]=o*h,e[10]=v*f+u}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(bv,t,Ev)}lookAt(t,e,n){let i=this.elements;return Kn.subVectors(t,e),Kn.lengthSq()===0&&(Kn.z=1),Kn.normalize(),Tr.crossVectors(n,Kn),Tr.lengthSq()===0&&(Math.abs(n.z)===1?Kn.x+=1e-4:Kn.z+=1e-4,Kn.normalize(),Tr.crossVectors(n,Kn)),Tr.normalize(),dh.crossVectors(Kn,Tr),i[0]=Tr.x,i[4]=dh.x,i[8]=Kn.x,i[1]=Tr.y,i[5]=dh.y,i[9]=Kn.y,i[2]=Tr.z,i[6]=dh.z,i[10]=Kn.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,i=e.elements,s=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],f=n[5],u=n[9],d=n[13],p=n[2],v=n[6],g=n[10],m=n[14],E=n[3],x=n[7],_=n[11],y=n[15],S=i[0],w=i[4],b=i[8],T=i[12],P=i[1],D=i[5],U=i[9],O=i[13],N=i[2],k=i[6],J=i[10],Z=i[14],ut=i[3],j=i[7],at=i[11],ot=i[15];return s[0]=a*S+o*P+l*N+c*ut,s[4]=a*w+o*D+l*k+c*j,s[8]=a*b+o*U+l*J+c*at,s[12]=a*T+o*O+l*Z+c*ot,s[1]=h*S+f*P+u*N+d*ut,s[5]=h*w+f*D+u*k+d*j,s[9]=h*b+f*U+u*J+d*at,s[13]=h*T+f*O+u*Z+d*ot,s[2]=p*S+v*P+g*N+m*ut,s[6]=p*w+v*D+g*k+m*j,s[10]=p*b+v*U+g*J+m*at,s[14]=p*T+v*O+g*Z+m*ot,s[3]=E*S+x*P+_*N+y*ut,s[7]=E*w+x*D+_*k+y*j,s[11]=E*b+x*U+_*J+y*at,s[15]=E*T+x*O+_*Z+y*ot,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[4],i=t[8],s=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],f=t[6],u=t[10],d=t[14],p=t[3],v=t[7],g=t[11],m=t[15],E=l*d-c*u,x=o*d-c*f,_=o*u-l*f,y=a*d-c*h,S=a*u-l*h,w=a*f-o*h;return e*(v*E-g*x+m*_)-n*(p*E-g*y+m*S)+i*(p*x-v*y+m*w)-s*(p*_-v*S+g*w)}determinantAffine(){let t=this.elements,e=t[0],n=t[4],i=t[8],s=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-n*(s*h-o*l)+i*(s*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){let i=this.elements;return t.isVector3?(i[12]=t.x,i[13]=t.y,i[14]=t.z):(i[12]=t,i[13]=e,i[14]=n),this}invert(){let t=this.elements,e=t[0],n=t[1],i=t[2],s=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],f=t[9],u=t[10],d=t[11],p=t[12],v=t[13],g=t[14],m=t[15],E=e*o-n*a,x=e*l-i*a,_=e*c-s*a,y=n*l-i*o,S=n*c-s*o,w=i*c-s*l,b=h*v-f*p,T=h*g-u*p,P=h*m-d*p,D=f*g-u*v,U=f*m-d*v,O=u*m-d*g,N=E*O-x*U+_*D+y*P-S*T+w*b;if(N===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let k=1/N;return t[0]=(o*O-l*U+c*D)*k,t[1]=(i*U-n*O-s*D)*k,t[2]=(v*w-g*S+m*y)*k,t[3]=(u*S-f*w-d*y)*k,t[4]=(l*P-a*O-c*T)*k,t[5]=(e*O-i*P+s*T)*k,t[6]=(g*_-p*w-m*x)*k,t[7]=(h*w-u*_+d*x)*k,t[8]=(a*U-o*P+c*b)*k,t[9]=(n*P-e*U-s*b)*k,t[10]=(p*S-v*_+m*E)*k,t[11]=(f*_-h*S-d*E)*k,t[12]=(o*T-a*D-l*b)*k,t[13]=(e*D-n*T+i*b)*k,t[14]=(v*x-p*y-g*E)*k,t[15]=(h*y-f*x+u*E)*k,this}scale(t){let e=this.elements,n=t.x,i=t.y,s=t.z;return e[0]*=n,e[4]*=i,e[8]*=s,e[1]*=n,e[5]*=i,e[9]*=s,e[2]*=n,e[6]*=i,e[10]*=s,e[3]*=n,e[7]*=i,e[11]*=s,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],i=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,i))}makeTranslation(t,e,n){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let n=Math.cos(e),i=Math.sin(e),s=1-n,a=t.x,o=t.y,l=t.z,c=s*a,h=s*o;return this.set(c*a+n,c*o-i*l,c*l+i*o,0,c*o+i*l,h*o+n,h*l-i*a,0,c*l-i*o,h*l+i*a,s*l*l+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,i,s,a){return this.set(1,n,s,0,t,1,a,0,e,i,1,0,0,0,0,1),this}compose(t,e,n){let i=this.elements,s=e._x,a=e._y,o=e._z,l=e._w,c=s+s,h=a+a,f=o+o,u=s*c,d=s*h,p=s*f,v=a*h,g=a*f,m=o*f,E=l*c,x=l*h,_=l*f,y=n.x,S=n.y,w=n.z;return i[0]=(1-(v+m))*y,i[1]=(d+_)*y,i[2]=(p-x)*y,i[3]=0,i[4]=(d-_)*S,i[5]=(1-(u+m))*S,i[6]=(g+E)*S,i[7]=0,i[8]=(p+x)*w,i[9]=(g-E)*w,i[10]=(1-(u+v))*w,i[11]=0,i[12]=t.x,i[13]=t.y,i[14]=t.z,i[15]=1,this}decompose(t,e,n){let i=this.elements;t.x=i[12],t.y=i[13],t.z=i[14];let s=this.determinantAffine();if(s===0)return n.set(1,1,1),e.identity(),this;let a=Ks.set(i[0],i[1],i[2]).length(),o=Ks.set(i[4],i[5],i[6]).length(),l=Ks.set(i[8],i[9],i[10]).length();s<0&&(a=-a),vi.copy(this);let c=1/a,h=1/o,f=1/l;return vi.elements[0]*=c,vi.elements[1]*=c,vi.elements[2]*=c,vi.elements[4]*=h,vi.elements[5]*=h,vi.elements[6]*=h,vi.elements[8]*=f,vi.elements[9]*=f,vi.elements[10]*=f,e.setFromRotationMatrix(vi),n.x=a,n.y=o,n.z=l,this}makePerspective(t,e,n,i,s,a,o=Wn,l=!1){let c=this.elements,h=2*s/(e-t),f=2*s/(n-i),u=(e+t)/(e-t),d=(n+i)/(n-i),p,v;if(l)p=s/(a-s),v=a*s/(a-s);else if(o===Wn)p=-(a+s)/(a-s),v=-2*a*s/(a-s);else if(o===Nr)p=-a/(a-s),v=-a*s/(a-s);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=f,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=v,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,n,i,s,a,o=Wn,l=!1){let c=this.elements,h=2/(e-t),f=2/(n-i),u=-(e+t)/(e-t),d=-(n+i)/(n-i),p,v;if(l)p=1/(a-s),v=a/(a-s);else if(o===Wn)p=-2/(a-s),v=-(a+s)/(a-s);else if(o===Nr)p=-1/(a-s),v=-s/(a-s);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=u,c[1]=0,c[5]=f,c[9]=0,c[13]=d,c[2]=0,c[6]=0,c[10]=p,c[14]=v,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,n=t.elements;for(let i=0;i<16;i++)if(e[i]!==n[i])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}};hf.prototype.isMatrix4=!0;var Gt=hf,Ks=new I,vi=new Gt,bv=new I(0,0,0),Ev=new I(1,1,1),Tr=new I,dh=new I,Kn=new I,t0=new Gt,e0=new Ve,Tn=class r{constructor(t=0,e=0,n=0,i=r.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=i}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,i=this._order){return this._x=t,this._y=e,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){let i=t.elements,s=i[0],a=i[4],o=i[8],l=i[1],c=i[5],h=i[9],f=i[2],u=i[6],d=i[10];switch(e){case"XYZ":this._y=Math.asin(Jt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-a,s)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Jt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-f,s),this._z=0);break;case"ZXY":this._x=Math.asin(Jt(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-f,d),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,s));break;case"ZYX":this._y=Math.asin(-Jt(f,-1,1)),Math.abs(f)<.9999999?(this._x=Math.atan2(u,d),this._z=Math.atan2(l,s)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(Jt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-f,s)):(this._x=0,this._y=Math.atan2(o,d));break;case"XZY":this._z=Math.asin(-Jt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(o,s)):(this._x=Math.atan2(-h,d),this._y=0);break;default:Tt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,n===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,n){return t0.makeRotationFromQuaternion(t),this.setFromRotationMatrix(t0,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return e0.setFromEuler(this),this.setFromQuaternion(e0,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Tn.DEFAULT_ORDER="XYZ";var gs=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},wv=0,n0=new I,js=new Ve,Qi=new Gt,ph=new I,wo=new I,Tv=new I,Av=new Ve,i0=new I(1,0,0),r0=new I(0,1,0),s0=new I(0,0,1),a0={type:"added"},Rv={type:"removed"},Qs={type:"childadded",child:null},rd={type:"childremoved",child:null},_e=class r extends qn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:wv++}),this.uuid=Qn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=r.DEFAULT_UP.clone();let t=new I,e=new Tn,n=new Ve,i=new I(1,1,1);function s(){n.setFromEuler(e,!1)}function a(){e.setFromQuaternion(n,void 0,!1)}e._onChange(s),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new Gt},normalMatrix:{value:new Qt}}),this.matrix=new Gt,this.matrixWorld=new Gt,this.matrixAutoUpdate=r.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=r.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new gs,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return js.setFromAxisAngle(t,e),this.quaternion.multiply(js),this}rotateOnWorldAxis(t,e){return js.setFromAxisAngle(t,e),this.quaternion.premultiply(js),this}rotateX(t){return this.rotateOnAxis(i0,t)}rotateY(t){return this.rotateOnAxis(r0,t)}rotateZ(t){return this.rotateOnAxis(s0,t)}translateOnAxis(t,e){return n0.copy(t).applyQuaternion(this.quaternion),this.position.add(n0.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(i0,t)}translateY(t){return this.translateOnAxis(r0,t)}translateZ(t){return this.translateOnAxis(s0,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Qi.copy(this.matrixWorld).invert())}lookAt(t,e,n){t.isVector3?ph.copy(t):ph.set(t,e,n);let i=this.parent;this.updateWorldMatrix(!0,!1),wo.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Qi.lookAt(wo,ph,this.up):Qi.lookAt(ph,wo,this.up),this.quaternion.setFromRotationMatrix(Qi),i&&(Qi.extractRotation(i.matrixWorld),js.setFromRotationMatrix(Qi),this.quaternion.premultiply(js.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(kt("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(a0),Qs.child=t,this.dispatchEvent(Qs),Qs.child=null):kt("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Rv),rd.child=t,this.dispatchEvent(rd),rd.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Qi.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Qi.multiply(t.parent.matrixWorld)),t.applyMatrix4(Qi),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(a0),Qs.child=t,this.dispatchEvent(Qs),Qs.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,i=this.children.length;n<i;n++){let a=this.children[n].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,n=[]){this[t]===e&&n.push(this);let i=this.children;for(let s=0,a=i.length;s<a;s++)i[s].getObjectsByProperty(t,e,n);return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(wo,t,Tv),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(wo,Av,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){}traverse(t){t(this);let e=this.children;for(let n=0,i=e.length;n<i;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let n=0,i=e.length;n<i;n++)e[n].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,n=t.y,i=t.z,s=this.matrix.elements;s[12]+=e-s[0]*e-s[4]*n-s[8]*i,s[13]+=n-s[1]*e-s[5]*n-s[9]*i,s[14]+=i-s[2]*e-s[6]*n-s[10]*i}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let n=0,i=e.length;n<i;n++)e[n].updateMatrixWorld(t)}updateWorldMatrix(t,e,n=!1){let i=this.parent;if(t===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),e===!0){let s=this.children;for(let a=0,o=s.length;a<o;a++)s[a].updateWorldMatrix(!1,!0,n)}}toJSON(t){let e=t===void 0||typeof t=="string",n={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let i={};i.uuid=this.uuid,i.type=this.type,i.name=this.name,i.castShadow=this.castShadow,i.receiveShadow=this.receiveShadow,i.visible=this.visible,i.frustumCulled=this.frustumCulled,i.renderOrder=this.renderOrder,i.static=this.static,i.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(i.userData=this.userData),i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.pivot!==null&&(i.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(i.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(i.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(i.type="InstancedMesh",i.count=this.count,i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(i.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),i.instanceInfo=this._instanceInfo.map(o=>({...o})),i.availableInstanceIds=this._availableInstanceIds.slice(),i.availableGeometryIds=this._availableGeometryIds.slice(),i.nextIndexStart=this._nextIndexStart,i.nextVertexStart=this._nextVertexStart,i.geometryCount=this._geometryCount,i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.matricesTexture=this._matricesTexture.toJSON(t),i.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(i.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(i.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(i.boundingBox=this.boundingBox.toJSON()));function s(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?i.background=this.background.toJSON():this.background.isTexture&&(i.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(i.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){i.geometry=s(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let f=l[c];s(t.shapes,f)}else s(t.shapes,l)}}if(this.isSkinnedMesh&&(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(t.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(s(t.materials,this.material[l]));i.material=o}else i.material=s(t.materials,this.material);if(this.children.length>0){i.children=[];for(let o=0;o<this.children.length;o++)i.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){i.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];i.animations.push(s(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),f=a(t.shapes),u=a(t.skeletons),d=a(t.animations),p=a(t.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),f.length>0&&(n.shapes=f),u.length>0&&(n.skeletons=u),d.length>0&&(n.animations=d),p.length>0&&(n.nodes=p)}return n.object=i,n;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){let i=t.children[n];this.add(i.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}};_e.DEFAULT_UP=new I(0,1,0);_e.DEFAULT_MATRIX_AUTO_UPDATE=!0;_e.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var ar=class extends _e{constructor(){super(),this.isGroup=!0,this.type="Group"}},Cv={type:"move"},_s=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new ar,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new ar,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new I,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new I),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new ar,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new I,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new I,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,n){let i=null,s=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let v of t.hand.values()){let g=e.getJointPose(v,n),m=this._getHandJoint(c,v);g!==null&&(m.matrix.fromArray(g.transform.matrix),m.matrix.decompose(m.position,m.rotation,m.scale),m.matrixWorldNeedsUpdate=!0,m.jointRadius=g.radius),m.visible=g!==null}let h=c.joints["index-finger-tip"],f=c.joints["thumb-tip"],u=h.position.distanceTo(f.position),d=.02,p=.005;c.inputState.pinching&&u>d+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&u<=d-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(s=e.getPose(t.gripSpace,n),s!==null&&(l.matrix.fromArray(s.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,s.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(s.linearVelocity)):l.hasLinearVelocity=!1,s.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(s.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(i=e.getPose(t.targetRaySpace,n),i===null&&s!==null&&(i=s),i!==null&&(o.matrix.fromArray(i.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,i.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(i.linearVelocity)):o.hasLinearVelocity=!1,i.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(i.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Cv)))}return o!==null&&(o.visible=i!==null),l!==null&&(l.visible=s!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let n=new ar;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}},s_={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ar={h:0,s:0,l:0},mh={h:0,s:0,l:0};function sd(r,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?r+(t-r)*6*e:e<1/2?t:e<2/3?r+(t-r)*6*(2/3-e):r}var ct=class{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){let i=t;i&&i.isColor?this.copy(i):typeof i=="number"?this.setHex(i):typeof i=="string"&&this.setStyle(i)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=De){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,se.colorSpaceToWorking(this,e),this}setRGB(t,e,n,i=se.workingColorSpace){return this.r=t,this.g=e,this.b=n,se.colorSpaceToWorking(this,i),this}setHSL(t,e,n,i=se.workingColorSpace){if(t=Lp(t,1),e=Jt(e,0,1),n=Jt(n,0,1),e===0)this.r=this.g=this.b=n;else{let s=n<=.5?n*(1+e):n+e-n*e,a=2*n-s;this.r=sd(a,s,t+1/3),this.g=sd(a,s,t),this.b=sd(a,s,t-1/3)}return se.colorSpaceToWorking(this,i),this}setStyle(t,e=De){function n(s){s!==void 0&&parseFloat(s)<1&&Tt("Color: Alpha component of "+t+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(t)){let s,a=i[1],o=i[2];switch(a){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,e);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,e);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,e);break;default:Tt("Color: Unknown color model "+t)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(t)){let s=i[1],a=s.length;if(a===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(s,16),e);Tt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=De){let n=s_[t.toLowerCase()];return n!==void 0?this.setHex(n,e):Tt("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=or(t.r),this.g=or(t.g),this.b=or(t.b),this}copyLinearToSRGB(t){return this.r=_a(t.r),this.g=_a(t.g),this.b=_a(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=De){return se.workingToColorSpace(En.copy(this),t),Math.round(Jt(En.r*255,0,255))*65536+Math.round(Jt(En.g*255,0,255))*256+Math.round(Jt(En.b*255,0,255))}getHexString(t=De){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=se.workingColorSpace){se.workingToColorSpace(En.copy(this),e);let n=En.r,i=En.g,s=En.b,a=Math.max(n,i,s),o=Math.min(n,i,s),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let f=a-o;switch(c=h<=.5?f/(a+o):f/(2-a-o),a){case n:l=(i-s)/f+(i<s?6:0);break;case i:l=(s-n)/f+2;break;case s:l=(n-i)/f+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=se.workingColorSpace){return se.workingToColorSpace(En.copy(this),e),t.r=En.r,t.g=En.g,t.b=En.b,t}getStyle(t=De){se.workingToColorSpace(En.copy(this),t);let e=En.r,n=En.g,i=En.b;return t!==De?`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(t,e,n){return this.getHSL(Ar),this.setHSL(Ar.h+t,Ar.s+e,Ar.l+n)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){this.getHSL(Ar),t.getHSL(mh);let n=ko(Ar.h,mh.h,e),i=ko(Ar.s,mh.s,e),s=ko(Ar.l,mh.l,e);return this.setHSL(n,i,s),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,n=this.g,i=this.b,s=t.elements;return this.r=s[0]*e+s[3]*n+s[6]*i,this.g=s[1]*e+s[4]*n+s[7]*i,this.b=s[2]*e+s[5]*n+s[8]*i,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},En=new ct;ct.NAMES=s_;var tl=class r{constructor(t,e=25e-5){this.isFogExp2=!0,this.name="",this.color=new ct(t),this.density=e}clone(){return new r(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}},xs=class r{constructor(t,e=1,n=1e3){this.isFog=!0,this.name="",this.color=new ct(t),this.near=e,this.far=n}clone(){return new r(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},Ti=class extends _e{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Tn,this.environmentIntensity=1,this.environmentRotation=new Tn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),t.background!==null&&(this.background=t.background.clone()),t.environment!==null&&(this.environment=t.environment.clone()),t.fog!==null&&(this.fog=t.fog.clone()),this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),t.overrideMaterial!==null&&(this.overrideMaterial=t.overrideMaterial.clone()),this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},yi=new I,tr=new I,ad=new I,er=new I,ta=new I,ea=new I,o0=new I,od=new I,ld=new I,cd=new I,hd=new ce,ud=new ce,fd=new ce,bi=class r{constructor(t=new I,e=new I,n=new I){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,i){i.subVectors(n,e),yi.subVectors(t,e),i.cross(yi);let s=i.lengthSq();return s>0?i.multiplyScalar(1/Math.sqrt(s)):i.set(0,0,0)}static getBarycoord(t,e,n,i,s){yi.subVectors(i,e),tr.subVectors(n,e),ad.subVectors(t,e);let a=yi.dot(yi),o=yi.dot(tr),l=yi.dot(ad),c=tr.dot(tr),h=tr.dot(ad),f=a*c-o*o;if(f===0)return s.set(0,0,0),null;let u=1/f,d=(c*l-o*h)*u,p=(a*h-o*l)*u;return s.set(1-d-p,p,d)}static containsPoint(t,e,n,i){return this.getBarycoord(t,e,n,i,er)===null?!1:er.x>=0&&er.y>=0&&er.x+er.y<=1}static getInterpolation(t,e,n,i,s,a,o,l){return this.getBarycoord(t,e,n,i,er)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(s,er.x),l.addScaledVector(a,er.y),l.addScaledVector(o,er.z),l)}static getInterpolatedAttribute(t,e,n,i,s,a){return hd.setScalar(0),ud.setScalar(0),fd.setScalar(0),hd.fromBufferAttribute(t,e),ud.fromBufferAttribute(t,n),fd.fromBufferAttribute(t,i),a.setScalar(0),a.addScaledVector(hd,s.x),a.addScaledVector(ud,s.y),a.addScaledVector(fd,s.z),a}static isFrontFacing(t,e,n,i){return yi.subVectors(n,e),tr.subVectors(t,e),yi.cross(tr).dot(i)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,i){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[i]),this}setFromAttributeAndIndices(t,e,n,i){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,i),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return yi.subVectors(this.c,this.b),tr.subVectors(this.a,this.b),yi.cross(tr).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return r.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return r.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,n,i,s){return r.getInterpolation(t,this.a,this.b,this.c,e,n,i,s)}containsPoint(t){return r.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return r.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let n=this.a,i=this.b,s=this.c,a,o;ta.subVectors(i,n),ea.subVectors(s,n),od.subVectors(t,n);let l=ta.dot(od),c=ea.dot(od);if(l<=0&&c<=0)return e.copy(n);ld.subVectors(t,i);let h=ta.dot(ld),f=ea.dot(ld);if(h>=0&&f<=h)return e.copy(i);let u=l*f-h*c;if(u<=0&&l>=0&&h<=0)return a=l/(l-h),e.copy(n).addScaledVector(ta,a);cd.subVectors(t,s);let d=ta.dot(cd),p=ea.dot(cd);if(p>=0&&d<=p)return e.copy(s);let v=d*c-l*p;if(v<=0&&c>=0&&p<=0)return o=c/(c-p),e.copy(n).addScaledVector(ea,o);let g=h*p-d*f;if(g<=0&&f-h>=0&&d-p>=0)return o0.subVectors(s,i),o=(f-h)/(f-h+(d-p)),e.copy(i).addScaledVector(o0,o);let m=1/(g+v+u);return a=v*m,o=u*m,e.copy(n).addScaledVector(ta,a).addScaledVector(ea,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},$e=class{constructor(t=new I(1/0,1/0,1/0),e=new I(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(Mi.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(Mi.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=Mi.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let n=t.geometry;if(n!==void 0){let s=n.getAttribute("position");if(e===!0&&s!==void 0&&t.isInstancedMesh!==!0)for(let a=0,o=s.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,Mi):Mi.fromBufferAttribute(s,a),Mi.applyMatrix4(t.matrixWorld),this.expandByPoint(Mi);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),gh.copy(t.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),gh.copy(n.boundingBox)),gh.applyMatrix4(t.matrixWorld),this.union(gh)}let i=t.children;for(let s=0,a=i.length;s<a;s++)this.expandByObject(i[s],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,Mi),Mi.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,n;return t.normal.x>0?(e=t.normal.x*this.min.x,n=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,n=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z),e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(To),_h.subVectors(this.max,To),na.subVectors(t.a,To),ia.subVectors(t.b,To),ra.subVectors(t.c,To),Rr.subVectors(ia,na),Cr.subVectors(ra,ia),ts.subVectors(na,ra);let e=[0,-Rr.z,Rr.y,0,-Cr.z,Cr.y,0,-ts.z,ts.y,Rr.z,0,-Rr.x,Cr.z,0,-Cr.x,ts.z,0,-ts.x,-Rr.y,Rr.x,0,-Cr.y,Cr.x,0,-ts.y,ts.x,0];return!dd(e,na,ia,ra,_h)||(e=[1,0,0,0,1,0,0,0,1],!dd(e,na,ia,ra,_h))?!1:(xh.crossVectors(Rr,Cr),e=[xh.x,xh.y,xh.z],dd(e,na,ia,ra,_h))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Mi).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Mi).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(nr[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),nr[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),nr[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),nr[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),nr[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),nr[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),nr[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),nr[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(nr),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},nr=[new I,new I,new I,new I,new I,new I,new I,new I],Mi=new I,gh=new $e,na=new I,ia=new I,ra=new I,Rr=new I,Cr=new I,ts=new I,To=new I,_h=new I,xh=new I,es=new I;function dd(r,t,e,n,i){for(let s=0,a=r.length-3;s<=a;s+=3){es.fromArray(r,s);let o=i.x*Math.abs(es.x)+i.y*Math.abs(es.y)+i.z*Math.abs(es.z),l=t.dot(es),c=e.dot(es),h=n.dot(es);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var sr=Pv();function Pv(){let r=new ArrayBuffer(4),t=new Float32Array(r),e=new Uint32Array(r),n=new Uint32Array(512),i=new Uint32Array(512);for(let l=0;l<256;++l){let c=l-127;c<-27?(n[l]=0,n[l|256]=32768,i[l]=24,i[l|256]=24):c<-14?(n[l]=1024>>-c-14,n[l|256]=1024>>-c-14|32768,i[l]=-c-1,i[l|256]=-c-1):c<=15?(n[l]=c+15<<10,n[l|256]=c+15<<10|32768,i[l]=13,i[l|256]=13):c<128?(n[l]=31744,n[l|256]=64512,i[l]=24,i[l|256]=24):(n[l]=31744,n[l|256]=64512,i[l]=13,i[l|256]=13)}let s=new Uint32Array(2048),a=new Uint32Array(64),o=new Uint32Array(64);for(let l=1;l<1024;++l){let c=l<<13,h=0;for(;(c&8388608)===0;)c<<=1,h-=8388608;c&=-8388609,h+=947912704,s[l]=c|h}for(let l=1024;l<2048;++l)s[l]=939524096+(l-1024<<13);for(let l=1;l<31;++l)a[l]=l<<23;a[31]=1199570944,a[32]=2147483648;for(let l=33;l<63;++l)a[l]=2147483648+(l-32<<23);a[63]=3347054592;for(let l=1;l<64;++l)l!==32&&(o[l]=1024);return{floatView:t,uint32View:e,baseTable:n,shiftTable:i,mantissaTable:s,exponentTable:a,offsetTable:o}}function Vn(r){Math.abs(r)>65504&&Tt("DataUtils.toHalfFloat(): Value out of range."),r=Jt(r,-65504,65504),sr.floatView[0]=r;let t=sr.uint32View[0],e=t>>23&511;return sr.baseTable[e]+((t&8388607)>>sr.shiftTable[e])}function Oo(r){let t=r>>10;return sr.uint32View[0]=sr.mantissaTable[sr.offsetTable[t]+(r&1023)]+sr.exponentTable[t],sr.floatView[0]}var au=class{static toHalfFloat(t){return Vn(t)}static fromHalfFloat(t){return Oo(t)}},Qe=new I,vh=new it,Iv=0,ae=class extends qn{constructor(t,e,n=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Iv++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=Gc,this.updateRanges=[],this.gpuType=en,this.version=0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let i=0,s=this.itemSize;i<s;i++)this.array[t+i]=e.array[n+i];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)vh.fromBufferAttribute(this,e),vh.applyMatrix3(t),this.setXY(e,vh.x,vh.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)Qe.fromBufferAttribute(this,e),Qe.applyMatrix3(t),this.setXYZ(e,Qe.x,Qe.y,Qe.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)Qe.fromBufferAttribute(this,e),Qe.applyMatrix4(t),this.setXYZ(e,Qe.x,Qe.y,Qe.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)Qe.fromBufferAttribute(this,e),Qe.applyNormalMatrix(t),this.setXYZ(e,Qe.x,Qe.y,Qe.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)Qe.fromBufferAttribute(this,e),Qe.transformDirection(t),this.setXYZ(e,Qe.x,Qe.y,Qe.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];return this.normalized&&(n=Fn(n,this.array)),n}setComponent(t,e,n){return this.normalized&&(n=ee(n,this.array)),this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=Fn(e,this.array)),e}setX(t,e){return this.normalized&&(e=ee(e,this.array)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=Fn(e,this.array)),e}setY(t,e){return this.normalized&&(e=ee(e,this.array)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=Fn(e,this.array)),e}setZ(t,e){return this.normalized&&(e=ee(e,this.array)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=Fn(e,this.array)),e}setW(t,e){return this.normalized&&(e=ee(e,this.array)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array)),this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,i){return t*=this.itemSize,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array),i=ee(i,this.array)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=i,this}setXYZW(t,e,n,i,s){return t*=this.itemSize,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array),i=ee(i,this.array),s=ee(s,this.array)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=i,this.array[t+3]=s,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}},ou=class extends ae{constructor(t,e,n){super(new Int8Array(t),e,n)}},lu=class extends ae{constructor(t,e,n){super(new Uint8Array(t),e,n)}},cu=class extends ae{constructor(t,e,n){super(new Uint8ClampedArray(t),e,n)}},hu=class extends ae{constructor(t,e,n){super(new Int16Array(t),e,n)}},Ta=class extends ae{constructor(t,e,n){super(new Uint16Array(t),e,n)}},uu=class extends ae{constructor(t,e,n){super(new Int32Array(t),e,n)}},Aa=class extends ae{constructor(t,e,n){super(new Uint32Array(t),e,n)}},fu=class extends ae{constructor(t,e,n){super(new Uint16Array(t),e,n),this.isFloat16BufferAttribute=!0}getX(t){let e=Oo(this.array[t*this.itemSize]);return this.normalized&&(e=Fn(e,this.array)),e}setX(t,e){return this.normalized&&(e=ee(e,this.array)),this.array[t*this.itemSize]=Vn(e),this}getY(t){let e=Oo(this.array[t*this.itemSize+1]);return this.normalized&&(e=Fn(e,this.array)),e}setY(t,e){return this.normalized&&(e=ee(e,this.array)),this.array[t*this.itemSize+1]=Vn(e),this}getZ(t){let e=Oo(this.array[t*this.itemSize+2]);return this.normalized&&(e=Fn(e,this.array)),e}setZ(t,e){return this.normalized&&(e=ee(e,this.array)),this.array[t*this.itemSize+2]=Vn(e),this}getW(t){let e=Oo(this.array[t*this.itemSize+3]);return this.normalized&&(e=Fn(e,this.array)),e}setW(t,e){return this.normalized&&(e=ee(e,this.array)),this.array[t*this.itemSize+3]=Vn(e),this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array)),this.array[t+0]=Vn(e),this.array[t+1]=Vn(n),this}setXYZ(t,e,n,i){return t*=this.itemSize,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array),i=ee(i,this.array)),this.array[t+0]=Vn(e),this.array[t+1]=Vn(n),this.array[t+2]=Vn(i),this}setXYZW(t,e,n,i,s){return t*=this.itemSize,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array),i=ee(i,this.array),s=ee(s,this.array)),this.array[t+0]=Vn(e),this.array[t+1]=Vn(n),this.array[t+2]=Vn(i),this.array[t+3]=Vn(s),this}},ht=class extends ae{constructor(t,e,n){super(new Float32Array(t),e,n)}},Lv=new $e,Ao=new I,pd=new I,tn=class{constructor(t=new I,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let n=this.center;e!==void 0?n.copy(e):Lv.setFromPoints(t).getCenter(n);let i=0;for(let s=0,a=t.length;s<a;s++)i=Math.max(i,n.distanceToSquared(t[s]));return this.radius=Math.sqrt(i),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let n=this.center.distanceToSquared(t);return e.copy(t),n>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;Ao.subVectors(t,this.center);let e=Ao.lengthSq();if(e>this.radius*this.radius){let n=Math.sqrt(e),i=(n-this.radius)*.5;this.center.addScaledVector(Ao,i/n),this.radius+=i}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(pd.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(Ao.copy(t.center).add(pd)),this.expandByPoint(Ao.copy(t.center).sub(pd))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},Dv=0,li=new Gt,md=new _e,sa=new I,jn=new $e,Ro=new $e,fn=new I,Dt=class r extends qn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Dv++}),this.uuid=Qn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(nv(t)?Aa:Ta)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let s=new Qt().getNormalMatrix(t);n.applyNormalMatrix(s),n.needsUpdate=!0}let i=this.attributes.tangent;return i!==void 0&&(i.transformDirection(t),i.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return li.makeRotationFromQuaternion(t),this.applyMatrix4(li),this}rotateX(t){return li.makeRotationX(t),this.applyMatrix4(li),this}rotateY(t){return li.makeRotationY(t),this.applyMatrix4(li),this}rotateZ(t){return li.makeRotationZ(t),this.applyMatrix4(li),this}translate(t,e,n){return li.makeTranslation(t,e,n),this.applyMatrix4(li),this}scale(t,e,n){return li.makeScale(t,e,n),this.applyMatrix4(li),this}lookAt(t){return md.lookAt(t),md.updateMatrix(),this.applyMatrix4(md.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(sa).negate(),this.translate(sa.x,sa.y,sa.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let n=[];for(let i=0,s=t.length;i<s;i++){let a=t[i];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new ht(n,3))}else{let n=Math.min(t.length,e.count);for(let i=0;i<n;i++){let s=t[i];e.setXYZ(i,s.x,s.y,s.z||0)}t.length>e.count&&Tt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new $e);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){kt("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new I(-1/0,-1/0,-1/0),new I(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,i=e.length;n<i;n++){let s=e[n];jn.setFromBufferAttribute(s),this.morphTargetsRelative?(fn.addVectors(this.boundingBox.min,jn.min),this.boundingBox.expandByPoint(fn),fn.addVectors(this.boundingBox.max,jn.max),this.boundingBox.expandByPoint(fn)):(this.boundingBox.expandByPoint(jn.min),this.boundingBox.expandByPoint(jn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&kt('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new tn);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){kt("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new I,1/0);return}if(t){let n=this.boundingSphere.center;if(jn.setFromBufferAttribute(t),e)for(let s=0,a=e.length;s<a;s++){let o=e[s];Ro.setFromBufferAttribute(o),this.morphTargetsRelative?(fn.addVectors(jn.min,Ro.min),jn.expandByPoint(fn),fn.addVectors(jn.max,Ro.max),jn.expandByPoint(fn)):(jn.expandByPoint(Ro.min),jn.expandByPoint(Ro.max))}jn.getCenter(n);let i=0;for(let s=0,a=t.count;s<a;s++)fn.fromBufferAttribute(t,s),i=Math.max(i,n.distanceToSquared(fn));if(e)for(let s=0,a=e.length;s<a;s++){let o=e[s],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)fn.fromBufferAttribute(o,c),l&&(sa.fromBufferAttribute(t,c),fn.add(sa)),i=Math.max(i,n.distanceToSquared(fn))}this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&kt('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){kt("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=e.position,i=e.normal,s=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==n.count)&&(a=new ae(new Float32Array(4*n.count),4),this.setAttribute("tangent",a));let o=[],l=[];for(let b=0;b<n.count;b++)o[b]=new I,l[b]=new I;let c=new I,h=new I,f=new I,u=new it,d=new it,p=new it,v=new I,g=new I;function m(b,T,P){c.fromBufferAttribute(n,b),h.fromBufferAttribute(n,T),f.fromBufferAttribute(n,P),u.fromBufferAttribute(s,b),d.fromBufferAttribute(s,T),p.fromBufferAttribute(s,P),h.sub(c),f.sub(c),d.sub(u),p.sub(u);let D=1/(d.x*p.y-p.x*d.y);isFinite(D)&&(v.copy(h).multiplyScalar(p.y).addScaledVector(f,-d.y).multiplyScalar(D),g.copy(f).multiplyScalar(d.x).addScaledVector(h,-p.x).multiplyScalar(D),o[b].add(v),o[T].add(v),o[P].add(v),l[b].add(g),l[T].add(g),l[P].add(g))}let E=this.groups;E.length===0&&(E=[{start:0,count:t.count}]);for(let b=0,T=E.length;b<T;++b){let P=E[b],D=P.start,U=P.count;for(let O=D,N=D+U;O<N;O+=3)m(t.getX(O+0),t.getX(O+1),t.getX(O+2))}let x=new I,_=new I,y=new I,S=new I;function w(b){y.fromBufferAttribute(i,b),S.copy(y);let T=o[b];x.copy(T),x.sub(y.multiplyScalar(y.dot(T))).normalize(),_.crossVectors(S,T);let D=_.dot(l[b])<0?-1:1;a.setXYZW(b,x.x,x.y,x.z,D)}for(let b=0,T=E.length;b<T;++b){let P=E[b],D=P.start,U=P.count;for(let O=D,N=D+U;O<N;O+=3)w(t.getX(O+0)),w(t.getX(O+1)),w(t.getX(O+2))}this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==e.count)n=new ae(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let u=0,d=n.count;u<d;u++)n.setXYZ(u,0,0,0);let i=new I,s=new I,a=new I,o=new I,l=new I,c=new I,h=new I,f=new I;if(t)for(let u=0,d=t.count;u<d;u+=3){let p=t.getX(u+0),v=t.getX(u+1),g=t.getX(u+2);i.fromBufferAttribute(e,p),s.fromBufferAttribute(e,v),a.fromBufferAttribute(e,g),h.subVectors(a,s),f.subVectors(i,s),h.cross(f),o.fromBufferAttribute(n,p),l.fromBufferAttribute(n,v),c.fromBufferAttribute(n,g),o.add(h),l.add(h),c.add(h),n.setXYZ(p,o.x,o.y,o.z),n.setXYZ(v,l.x,l.y,l.z),n.setXYZ(g,c.x,c.y,c.z)}else for(let u=0,d=e.count;u<d;u+=3)i.fromBufferAttribute(e,u+0),s.fromBufferAttribute(e,u+1),a.fromBufferAttribute(e,u+2),h.subVectors(a,s),f.subVectors(i,s),h.cross(f),n.setXYZ(u+0,h.x,h.y,h.z),n.setXYZ(u+1,h.x,h.y,h.z),n.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)fn.fromBufferAttribute(t,e),fn.normalize(),t.setXYZ(e,fn.x,fn.y,fn.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,f=o.normalized,u=new c.constructor(l.length*h),d=0,p=0;for(let v=0,g=l.length;v<g;v++){o.isInterleavedBufferAttribute?d=l[v]*o.data.stride+o.offset:d=l[v]*h;for(let m=0;m<h;m++)u[p++]=c[d++]}return new ae(u,h,f)}if(this.index===null)return Tt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new r,n=this.index.array,i=this.attributes;for(let o in i){let l=i[o],c=t(l,n);e.setAttribute(o,c)}let s=this.morphAttributes;for(let o in s){let l=[],c=s[o];for(let h=0,f=c.length;h<f;h++){let u=c[h],d=t(u,n);l.push(d)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let n=this.attributes;for(let l in n){let c=n[l];t.data.attributes[l]=c.toJSON(t.data)}let i={},s=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let f=0,u=c.length;f<u;f++){let d=c[f];h.push(d.toJSON(t.data))}h.length>0&&(i[l]=h,s=!0)}s&&(t.data.morphAttributes=i,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let n=t.index;n!==null&&this.setIndex(n.clone());let i=t.attributes;for(let c in i){let h=i[c];this.setAttribute(c,h.clone(e))}let s=t.morphAttributes;for(let c in s){let h=[],f=s[c];for(let u=0,d=f.length;u<d;u++)h.push(f[u].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let f=a[c];this.addGroup(f.start,f.count,f.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},vs=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=Gc,this.updateRanges=[],this.version=0,this.uuid=Qn()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,n){t*=this.stride,n*=e.stride;for(let i=0,s=this.stride;i<s;i++)this.array[t+i]=e.array[n+i];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Qn()),t.arrayBuffers[this.array.buffer._uuid]===void 0&&(t.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let e=new this.array.constructor(t.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(e,this.stride);return n.setUsage(this.usage),n}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){t.arrayBuffers===void 0&&(t.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Qn()),t.arrayBuffers[this.array.buffer._uuid]===void 0&&(t.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer)));let e={uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride};return e.usage=this.usage,e}},Nn=new I,Ur=class r{constructor(t,e,n,i=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=n,this.normalized=i}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,n=this.data.count;e<n;e++)Nn.fromBufferAttribute(this,e),Nn.applyMatrix4(t),this.setXYZ(e,Nn.x,Nn.y,Nn.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)Nn.fromBufferAttribute(this,e),Nn.applyNormalMatrix(t),this.setXYZ(e,Nn.x,Nn.y,Nn.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)Nn.fromBufferAttribute(this,e),Nn.transformDirection(t),this.setXYZ(e,Nn.x,Nn.y,Nn.z);return this}getComponent(t,e){let n=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(n=Fn(n,this.array)),n}setComponent(t,e,n){return this.normalized&&(n=ee(n,this.array)),this.data.array[t*this.data.stride+this.offset+e]=n,this}setX(t,e){return this.normalized&&(e=ee(e,this.array)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=ee(e,this.array)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=ee(e,this.array)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=ee(e,this.array)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=Fn(e,this.array)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=Fn(e,this.array)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=Fn(e,this.array)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=Fn(e,this.array)),e}setXY(t,e,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this}setXYZ(t,e,n,i){return t=t*this.data.stride+this.offset,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array),i=ee(i,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=i,this}setXYZW(t,e,n,i,s){return t=t*this.data.stride+this.offset,this.normalized&&(e=ee(e,this.array),n=ee(n,this.array),i=ee(i,this.array),s=ee(s,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=i,this.data.array[t+3]=s,this}clone(t){if(t===void 0){ba("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)e.push(this.data.array[i+s])}return new ae(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new r(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){ba("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)e.push(this.data.array[i+s])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}},gd=new I,Nv=new I,Fv=new Qt,ci=class{constructor(t=new I(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,i){return this.normal.set(t,e,n),this.constant=i,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){let i=gd.subVectors(n,e).cross(Nv.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(i,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,n=!0){let i=t.delta(gd),s=this.normal.dot(i);if(s===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/s;return n===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(i,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let n=e||Fv.getNormalMatrix(t),i=this.coplanarPoint(gd).applyMatrix4(t),s=this.normal.applyMatrix3(n).normalize();return this.constant=-i.dot(s),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},Uv=0,rn=class extends qn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Uv++}),this.uuid=Qn(),this.name="",this.type="Material",this.blending=Ds,this.side=pr,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=pf,this.blendDst=mf,this.blendEquation=Xr,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new ct(0,0,0),this.blendAlpha=0,this.depthFunc=ds,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Ep,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ho,this.stencilZFail=Ho,this.stencilZPass=Ho,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let n=t[e];if(n===void 0){Tt(`Material: parameter '${e}' has value of undefined.`);continue}let i=this[e];if(i===void 0){Tt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}i&&i.isColor?i.set(n):i&&i.isVector2&&n&&n.isVector2||i&&i.isEuler&&n&&n.isEuler||i&&i.isVector3&&n&&n.isVector3?i.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(s=>s.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function i(s){let a=[];for(let o in s){let l=s[o];delete l.metadata,a.push(l)}return a}if(e){let s=i(t.textures),a=i(t.images);s.length>0&&(n.textures=s),a.length>0&&(n.images=a)}return n}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new ct().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessRange=t.iridescenceThicknessRange),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(n=>new ci().fromJSON(n))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let n=t.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new it().fromArray(n)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new it().fromArray(t.clearcoatNormalScale)),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,n=null;if(e!==null){let i=e.length;n=new Array(i);for(let s=0;s!==i;++s)n[s]=e[s].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}},Ra=class extends rn{constructor(t){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new ct(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.rotation=t.rotation,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},aa,Co=new I,oa=new I,la=new I,ca=new it,Po=new it,a_=new Gt,yh=new I,Io=new I,Mh=new I,l0=new it,_d=new it,c0=new it,el=class extends _e{constructor(t=new Ra){if(super(),this.isSprite=!0,this.type="Sprite",aa===void 0){aa=new Dt;let e=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),n=new vs(e,5);aa.setIndex([0,1,2,0,2,3]),aa.setAttribute("position",new Ur(n,3,0,!1)),aa.setAttribute("uv",new Ur(n,2,3,!1))}this.geometry=aa,this.material=t,this.center=new it(.5,.5),this.count=1}intersectsFrustum(t){return t.intersectsSprite(this)}raycast(t,e){t.camera===null&&kt('Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),oa.setFromMatrixScale(this.matrixWorld),a_.copy(t.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(t.camera.matrixWorldInverse,this.matrixWorld),la.setFromMatrixPosition(this.modelViewMatrix),t.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&oa.multiplyScalar(-la.z);let n=this.material.rotation,i,s;n!==0&&(s=Math.cos(n),i=Math.sin(n));let a=this.center;Sh(yh.set(-.5,-.5,0),la,a,oa,i,s),Sh(Io.set(.5,-.5,0),la,a,oa,i,s),Sh(Mh.set(.5,.5,0),la,a,oa,i,s),l0.set(0,0),_d.set(1,0),c0.set(1,1);let o=t.ray.intersectTriangle(yh,Io,Mh,!1,Co);if(o===null&&(Sh(Io.set(-.5,.5,0),la,a,oa,i,s),_d.set(0,1),o=t.ray.intersectTriangle(yh,Mh,Io,!1,Co),o===null))return;let l=t.ray.origin.distanceTo(Co);l<t.near||l>t.far||e.push({distance:l,point:Co.clone(),uv:bi.getInterpolation(Co,yh,Io,Mh,l0,_d,c0,new it),face:null,object:this})}copy(t,e){return super.copy(t,e),t.center!==void 0&&this.center.copy(t.center),this.material=t.material,this}};function Sh(r,t,e,n,i,s){ca.subVectors(r,e).addScalar(.5).multiply(n),i!==void 0?(Po.x=s*ca.x-i*ca.y,Po.y=i*ca.x+s*ca.y):Po.copy(ca),r.copy(t),r.x+=Po.x,r.y+=Po.y,r.applyMatrix4(a_)}var bh=new I,h0=new I,nl=class extends _e{constructor(){super(),this.isLOD=!0,this._currentLevel=0,this.type="LOD",Object.defineProperties(this,{levels:{enumerable:!0,value:[]}}),this.autoUpdate=!0}copy(t){super.copy(t,!1);let e=t.levels;for(let n=0,i=e.length;n<i;n++){let s=e[n];this.addLevel(s.object.clone(),s.distance,s.hysteresis)}return this.autoUpdate=t.autoUpdate,this}addLevel(t,e=0,n=0){e=Math.abs(e);let i=this.levels,s;for(s=0;s<i.length&&!(e<i[s].distance);s++);return i.splice(s,0,{distance:e,hysteresis:n,object:t}),this.add(t),this}removeLevel(t){let e=this.levels;for(let n=0;n<e.length;n++)if(e[n].distance===t){let i=e.splice(n,1);return this.remove(i[0].object),!0}return!1}getCurrentLevel(){return this._currentLevel}getObjectForDistance(t){let e=this.levels;if(e.length>0){let n,i;for(n=1,i=e.length;n<i;n++){let s=e[n].distance;if(e[n].object.visible&&(s-=s*e[n].hysteresis),t<s)break}return e[n-1].object}return null}raycast(t,e){if(this.levels.length>0){bh.setFromMatrixPosition(this.matrixWorld);let i=t.ray.origin.distanceTo(bh);this.getObjectForDistance(i).raycast(t,e)}}update(t){let e=this.levels;if(e.length>1){bh.setFromMatrixPosition(t.matrixWorld),h0.setFromMatrixPosition(this.matrixWorld);let n=bh.distanceTo(h0)/t.zoom;e[0].object.visible=!0;let i,s;for(i=1,s=e.length;i<s;i++){let a=e[i].distance;if(e[i].object.visible&&(a-=a*e[i].hysteresis),n>=a)e[i-1].object.visible=!1,e[i].object.visible=!0;else break}for(this._currentLevel=i-1;i<s;i++)e[i].object.visible=!1}}toJSON(t){let e=super.toJSON(t);e.object.autoUpdate=this.autoUpdate,e.object.levels=[];let n=this.levels;for(let i=0,s=n.length;i<s;i++){let a=n[i];e.object.levels.push({object:a.object.uuid,distance:a.distance,hysteresis:a.hysteresis})}return e}},ir=new I,xd=new I,Eh=new I,wh=new I,hr=class{constructor(t=new I,e=new I(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,ir)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let n=e.dot(this.direction);return n<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=ir.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(ir.copy(this.origin).addScaledVector(this.direction,e),ir.distanceToSquared(t))}distanceSqToSegment(t,e,n,i){xd.copy(t).add(e).multiplyScalar(.5),Eh.copy(e).sub(t).normalize(),wh.copy(this.origin).sub(xd);let s=t.distanceTo(e)*.5,a=-this.direction.dot(Eh),o=wh.dot(this.direction),l=-wh.dot(Eh),c=wh.lengthSq(),h=Math.abs(1-a*a),f,u,d,p;if(h>0)if(f=a*l-o,u=a*o-l,p=s*h,f>=0)if(u>=-p)if(u<=p){let v=1/h;f*=v,u*=v,d=f*(f+a*u+2*o)+u*(a*f+u+2*l)+c}else u=s,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;else u=-s,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;else u<=-p?(f=Math.max(0,-(-a*s+o)),u=f>0?-s:Math.min(Math.max(-s,-l),s),d=-f*f+u*(u+2*l)+c):u<=p?(f=0,u=Math.min(Math.max(-s,-l),s),d=u*(u+2*l)+c):(f=Math.max(0,-(a*s+o)),u=f>0?s:Math.min(Math.max(-s,-l),s),d=-f*f+u*(u+2*l)+c);else u=a>0?-s:s,f=Math.max(0,-(a*u+o)),d=-f*f+u*(u+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,f),i&&i.copy(xd).addScaledVector(Eh,u),d}intersectSphere(t,e){if(t.radius<0)return null;ir.subVectors(t.center,this.origin);let n=ir.dot(this.direction),i=ir.dot(ir)-n*n,s=t.radius*t.radius;if(i>s)return null;let a=Math.sqrt(s-i),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){let n=this.distanceToPlane(t);return n===null?null:this.at(n,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let n,i,s,a,o,l,c=1/this.direction.x,h=1/this.direction.y,f=1/this.direction.z,u=this.origin;return c>=0?(n=(t.min.x-u.x)*c,i=(t.max.x-u.x)*c):(n=(t.max.x-u.x)*c,i=(t.min.x-u.x)*c),h>=0?(s=(t.min.y-u.y)*h,a=(t.max.y-u.y)*h):(s=(t.max.y-u.y)*h,a=(t.min.y-u.y)*h),n>a||s>i||((s>n||isNaN(n))&&(n=s),(a<i||isNaN(i))&&(i=a),f>=0?(o=(t.min.z-u.z)*f,l=(t.max.z-u.z)*f):(o=(t.max.z-u.z)*f,l=(t.min.z-u.z)*f),n>l||o>i)||((o>n||n!==n)&&(n=o),(l<i||i!==i)&&(i=l),i<0)?null:this.at(n>=0?n:i,e)}intersectsBox(t){return this.intersectBox(t,ir)!==null}intersectTriangle(t,e,n,i,s){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,f=t.x-a.x,u=t.y-a.y,d=t.z-a.z,p=e.x-a.x,v=e.y-a.y,g=e.z-a.z,m=n.x-a.x,E=n.y-a.y,x=n.z-a.z,_=Math.abs(l),y=Math.abs(c),S=Math.abs(h),w,b,T,P,D,U,O,N,k,J,Z,ut;if(_>=y&&_>=S?(T=l,U=f,k=p,ut=m,l>=0?(w=c,b=h,P=u,D=d,O=v,N=g,J=E,Z=x):(w=h,b=c,P=d,D=u,O=g,N=v,J=x,Z=E)):y>=S?(T=c,U=u,k=v,ut=E,c>=0?(w=h,b=l,P=d,D=f,O=g,N=p,J=x,Z=m):(w=l,b=h,P=f,D=d,O=p,N=g,J=m,Z=x)):(T=h,U=d,k=g,ut=x,h>=0?(w=l,b=c,P=f,D=u,O=p,N=v,J=m,Z=E):(w=c,b=l,P=u,D=f,O=v,N=p,J=E,Z=m)),T===0)return null;let j=w/T,at=b/T,ot=1/T,Ht=P-j*U,Ft=D-at*U,fe=O-j*k,te=N-at*k,jt=J-j*ut,tt=Z-at*ut,st=jt*te-tt*fe,Mt=Ht*tt-Ft*jt,Zt=fe*Ft-te*Ht;if(i){if(st<0||Mt<0||Zt<0)return null}else if((st<0||Mt<0||Zt<0)&&(st>0||Mt>0||Zt>0))return null;let Ct=st+Mt+Zt;if(Ct===0)return null;let $t=ot*(st*U+Mt*k+Zt*ut);return(Ct>0?$t<0:$t>0)?null:this.at($t/Ct,s)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},On=class extends rn{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new ct(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Tn,this.combine=Za,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},u0=new Gt,ns=new hr,Th=new tn,f0=new I,Ah=new I,Rh=new I,Ch=new I,vd=new I,Ph=new I,d0=new I,Ih=new I,ne=class extends _e{constructor(t=new Dt,e=new On){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=t.morphTargetInfluences.slice()),t.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary)),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let i=e[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,a=i.length;s<a;s++){let o=i[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=s}}}}getVertexPosition(t,e){let n=this.geometry,i=n.attributes.position,s=n.morphAttributes.position,a=n.morphTargetsRelative;e.fromBufferAttribute(i,t);let o=this.morphTargetInfluences;if(s&&o){Ph.set(0,0,0);for(let l=0,c=s.length;l<c;l++){let h=o[l],f=s[l];h!==0&&(vd.fromBufferAttribute(f,t),a?Ph.addScaledVector(vd,h):Ph.addScaledVector(vd.sub(e),h))}e.add(Ph)}return e}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,i=this.material,s=this.matrixWorld;i!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),Th.copy(n.boundingSphere),Th.applyMatrix4(s),ns.copy(t.ray).recast(t.near),!(Th.containsPoint(ns.origin)===!1&&(ns.intersectSphere(Th,f0)===null||ns.origin.distanceToSquared(f0)>(t.far-t.near)**2))&&(u0.copy(s).invert(),ns.copy(t.ray).applyMatrix4(u0),!(n.boundingBox!==null&&ns.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(t,e,ns)))}_computeIntersections(t,e,n){let i,s=this.geometry,a=this.material,o=s.index,l=s.attributes.position,c=s.attributes.uv,h=s.attributes.uv1,f=s.attributes.normal,u=s.groups,d=s.drawRange;if(o!==null)if(Array.isArray(a))for(let p=0,v=u.length;p<v;p++){let g=u[p],m=a[g.materialIndex],E=Math.max(g.start,d.start),x=Math.min(o.count,Math.min(g.start+g.count,d.start+d.count));for(let _=E,y=x;_<y;_+=3){let S=o.getX(_),w=o.getX(_+1),b=o.getX(_+2);i=Lh(this,m,t,n,c,h,f,S,w,b),i&&(i.faceIndex=Math.floor(_/3),i.face.materialIndex=g.materialIndex,e.push(i))}}else{let p=Math.max(0,d.start),v=Math.min(o.count,d.start+d.count);for(let g=p,m=v;g<m;g+=3){let E=o.getX(g),x=o.getX(g+1),_=o.getX(g+2);i=Lh(this,a,t,n,c,h,f,E,x,_),i&&(i.faceIndex=Math.floor(g/3),e.push(i))}}else if(l!==void 0)if(Array.isArray(a))for(let p=0,v=u.length;p<v;p++){let g=u[p],m=a[g.materialIndex],E=Math.max(g.start,d.start),x=Math.min(l.count,Math.min(g.start+g.count,d.start+d.count));for(let _=E,y=x;_<y;_+=3){let S=_,w=_+1,b=_+2;i=Lh(this,m,t,n,c,h,f,S,w,b),i&&(i.faceIndex=Math.floor(_/3),i.face.materialIndex=g.materialIndex,e.push(i))}}else{let p=Math.max(0,d.start),v=Math.min(l.count,d.start+d.count);for(let g=p,m=v;g<m;g+=3){let E=g,x=g+1,_=g+2;i=Lh(this,a,t,n,c,h,f,E,x,_),i&&(i.faceIndex=Math.floor(g/3),e.push(i))}}}};function Ov(r,t,e,n,i,s,a,o){let l;if(t.side===on?l=n.intersectTriangle(a,s,i,!0,o):l=n.intersectTriangle(i,s,a,t.side===pr,o),l===null)return null;Ih.copy(o),Ih.applyMatrix4(r.matrixWorld);let c=e.ray.origin.distanceTo(Ih);return c<e.near||c>e.far?null:{distance:c,point:Ih.clone(),object:r}}function Lh(r,t,e,n,i,s,a,o,l,c){r.getVertexPosition(o,Ah),r.getVertexPosition(l,Rh),r.getVertexPosition(c,Ch);let h=Ov(r,t,e,n,Ah,Rh,Ch,d0);if(h){let f=new I;bi.getBarycoord(d0,Ah,Rh,Ch,f),i&&(h.uv=bi.getInterpolatedAttribute(i,o,l,c,f,new it)),s&&(h.uv1=bi.getInterpolatedAttribute(s,o,l,c,f,new it)),a&&(h.normal=bi.getInterpolatedAttribute(a,o,l,c,f,new I),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let u={a:o,b:l,c,normal:new I,materialIndex:0};bi.getNormal(Ah,Rh,Ch,u.normal),h.face=u,h.barycoord=f}return h}var Lo=new ce,p0=new ce,m0=new ce,Bv=new ce,g0=new Gt,Dh=new I,yd=new tn,_0=new Gt,Md=new hr,il=class extends ne{constructor(t,e){super(t,e),this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode=nu,this.bindMatrix=new Gt,this.bindMatrixInverse=new Gt,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let t=this.geometry;this.boundingBox===null&&(this.boundingBox=new $e),this.boundingBox.makeEmpty();let e=t.getAttribute("position");for(let n=0;n<e.count;n++)this.getVertexPosition(n,Dh),this.boundingBox.expandByPoint(Dh)}computeBoundingSphere(){let t=this.geometry;this.boundingSphere===null&&(this.boundingSphere=new tn),this.boundingSphere.makeEmpty();let e=t.getAttribute("position");for(let n=0;n<e.count;n++)this.getVertexPosition(n,Dh),this.boundingSphere.expandByPoint(Dh)}copy(t,e){return super.copy(t,e),this.bindMode=t.bindMode,this.bindMatrix.copy(t.bindMatrix),this.bindMatrixInverse.copy(t.bindMatrixInverse),this.skeleton=t.skeleton,t.boundingBox!==null&&(this.boundingBox=t.boundingBox.clone()),t.boundingSphere!==null&&(this.boundingSphere=t.boundingSphere.clone()),this}raycast(t,e){let n=this.material,i=this.matrixWorld;n!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),yd.copy(this.boundingSphere),yd.applyMatrix4(i),t.ray.intersectsSphere(yd)!==!1&&(_0.copy(i).invert(),Md.copy(t.ray).applyMatrix4(_0),!(this.boundingBox!==null&&Md.intersectsBox(this.boundingBox)===!1)&&this._computeIntersections(t,e,Md)))}getVertexPosition(t,e){return super.getVertexPosition(t,e),this.applyBoneTransform(t,e),e}bind(t,e){this.skeleton=t,e===void 0&&(this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),e=this.matrixWorld),this.bindMatrix.copy(e),this.bindMatrixInverse.copy(e).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let t=new ce,e=this.geometry.attributes.skinWeight;for(let n=0,i=e.count;n<i;n++){t.fromBufferAttribute(e,n);let s=1/t.manhattanLength();s!==1/0?t.multiplyScalar(s):t.set(1,0,0,0),e.setXYZW(n,t.x,t.y,t.z,t.w)}}updateMatrixWorld(t){super.updateMatrixWorld(t),this.bindMode===nu?this.bindMatrixInverse.copy(this.matrixWorld).invert():this.bindMode===xp?this.bindMatrixInverse.copy(this.bindMatrix).invert():Tt("SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(t,e){let n=this.skeleton,i=this.geometry;p0.fromBufferAttribute(i.attributes.skinIndex,t),m0.fromBufferAttribute(i.attributes.skinWeight,t),e.isVector4?(Lo.copy(e),e.set(0,0,0,0)):(Lo.set(...e,1),e.set(0,0,0)),Lo.applyMatrix4(this.bindMatrix);for(let s=0;s<4;s++){let a=m0.getComponent(s);if(a!==0){let o=p0.getComponent(s);g0.multiplyMatrices(n.bones[o].matrixWorld,n.boneInverses[o]),e.addScaledVector(Bv.copy(Lo).applyMatrix4(g0),a)}}return e.isVector4&&(e.w=Lo.w),e.applyMatrix4(this.bindMatrixInverse)}},Ca=class extends _e{constructor(){super(),this.isBone=!0,this.type="Bone"}},xn=class extends We{constructor(t=null,e=1,n=1,i,s,a,o,l,c=Fe,h=Fe,f,u){super(null,a,o,l,c,h,i,s,f,u),this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},x0=new Gt,zv=new Gt,rl=class r{constructor(t=[],e=[]){this.uuid=Qn(),this.bones=t.slice(0),this.boneInverses=e,this.boneMatrices=null,this.boneTexture=null,this.init()}init(){let t=this.bones,e=this.boneInverses;if(this.boneMatrices=new Float32Array(t.length*16),e.length===0)this.calculateInverses();else if(t.length!==e.length){Tt("Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let n=0,i=this.bones.length;n<i;n++)this.boneInverses.push(new Gt)}}calculateInverses(){this.boneInverses.length=0;for(let t=0,e=this.bones.length;t<e;t++){let n=new Gt;this.bones[t]&&n.copy(this.bones[t].matrixWorld).invert(),this.boneInverses.push(n)}}pose(){for(let t=0,e=this.bones.length;t<e;t++){let n=this.bones[t];n&&n.matrixWorld.copy(this.boneInverses[t]).invert()}for(let t=0,e=this.bones.length;t<e;t++){let n=this.bones[t];n&&(n.parent&&n.parent.isBone?(n.matrix.copy(n.parent.matrixWorld).invert(),n.matrix.multiply(n.matrixWorld)):n.matrix.copy(n.matrixWorld),n.matrix.decompose(n.position,n.quaternion,n.scale))}}update(){let t=this.bones,e=this.boneInverses,n=this.boneMatrices,i=this.boneTexture;for(let s=0,a=t.length;s<a;s++){let o=t[s]?t[s].matrixWorld:zv;x0.multiplyMatrices(o,e[s]),x0.toArray(n,s*16)}i!==null&&(i.needsUpdate=!0)}clone(){return new r(this.bones,this.boneInverses)}computeBoneTexture(){let t=Math.sqrt(this.bones.length*4);t=Math.ceil(t/4)*4,t=Math.max(t,4);let e=new Float32Array(t*t*4);e.set(this.boneMatrices);let n=new xn(e,t,t,nn,en);return n.needsUpdate=!0,this.boneMatrices=e,this.boneTexture=n,this}getBoneByName(t){for(let e=0,n=this.bones.length;e<n;e++){let i=this.bones[e];if(i.name===t)return i}}dispose(){this.boneTexture!==null&&(this.boneTexture.dispose(),this.boneTexture=null)}fromJSON(t,e){this.uuid=t.uuid;for(let n=0,i=t.bones.length;n<i;n++){let s=t.bones[n],a=e[s];a===void 0&&(Tt("Skeleton: No bone found with UUID:",s),a=new Ca),this.bones.push(a),this.boneInverses.push(new Gt().fromArray(t.boneInverses[n]))}return this.init(),this}toJSON(){let t={metadata:{version:4.7,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};t.uuid=this.uuid;let e=this.bones,n=this.boneInverses;for(let i=0,s=e.length;i<s;i++){let a=e[i];t.bones.push(a.uuid);let o=n[i];t.boneInverses.push(o.toArray())}return t}},Yn=class extends ae{constructor(t,e,n,i=1){super(t,e,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=i}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},ha=new Gt,v0=new Gt,Nh=[],y0=new $e,Hv=new Gt,Do=new ne,No=new tn,Ai=class extends ne{constructor(t,e,n){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new Yn(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let i=0;i<n;i++)this.setMatrixAt(i,Hv)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new $e),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,ha),y0.copy(t.boundingBox).applyMatrix4(ha),this.boundingBox.union(y0)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new tn),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,ha),No.copy(t.boundingSphere).applyMatrix4(ha),this.boundingSphere.union(No)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),t.morphTexture!==null&&(this.morphTexture=t.morphTexture.clone()),t.instanceColor!==null&&(this.instanceColor=t.instanceColor.clone()),this.count=t.count,t.boundingBox!==null&&(this.boundingBox=t.boundingBox.clone()),t.boundingSphere!==null&&(this.boundingSphere=t.boundingSphere.clone()),this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){let n=e.morphTargetInfluences,i=this.morphTexture.source.data.data,s=n.length+1,a=t*s+1;for(let o=0;o<n.length;o++)n[o]=i[a+o]}raycast(t,e){let n=this.matrixWorld,i=this.count;if(Do.geometry=this.geometry,Do.material=this.material,Do.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),No.copy(this.boundingSphere),No.applyMatrix4(n),t.ray.intersectsSphere(No)!==!1))for(let s=0;s<i;s++){this.getMatrixAt(s,ha),v0.multiplyMatrices(n,ha),Do.matrixWorld=v0,Do.raycast(t,Nh);for(let a=0,o=Nh.length;a<o;a++){let l=Nh[a];l.instanceId=s,l.object=this,e.push(l)}Nh.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new Yn(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){let n=e.morphTargetInfluences,i=n.length+1;this.morphTexture===null&&(this.morphTexture=new xn(new Float32Array(i*this.count),i,this.count,ac,en));let s=this.morphTexture.source.data.data,a=0;for(let c=0;c<n.length;c++)a+=n[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=i*t;return s[l]=o,s.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},is=new tn,kv=new it(.5,.5),Fh=new I,Vi=class{constructor(t=new ci,e=new ci,n=new ci,i=new ci,s=new ci,a=new ci){this.planes=[t,e,n,i,s,a]}set(t,e,n,i,s,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(n),o[3].copy(i),o[4].copy(s),o[5].copy(a),this}copy(t){let e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=Wn,n=!1){let i=this.planes,s=t.elements,a=s[0],o=s[1],l=s[2],c=s[3],h=s[4],f=s[5],u=s[6],d=s[7],p=s[8],v=s[9],g=s[10],m=s[11],E=s[12],x=s[13],_=s[14],y=s[15];if(i[0].setComponents(c-a,d-h,m-p,y-E).normalize(),i[1].setComponents(c+a,d+h,m+p,y+E).normalize(),i[2].setComponents(c+o,d+f,m+v,y+x).normalize(),i[3].setComponents(c-o,d-f,m-v,y-x).normalize(),n)i[4].setComponents(l,u,g,_).normalize(),i[5].setComponents(c-l,d-u,m-g,y-_).normalize();else if(i[4].setComponents(c-l,d-u,m-g,y-_).normalize(),e===Wn)i[5].setComponents(c+l,d+u,m+g,y+_).normalize();else if(e===Nr)i[5].setComponents(l,u,g,_).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),is.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),is.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(is)}intersectsSprite(t){is.center.set(0,0,0);let e=kv.distanceTo(t.center);return is.radius=.7071067811865476+e,is.applyMatrix4(t.matrixWorld),this.intersectsSphere(is)}intersectsSphere(t){let e=this.planes,n=t.center,i=-t.radius;for(let s=0;s<6;s++)if(e[s].distanceToPoint(n)<i)return!1;return!0}intersectsBox(t){let e=this.planes;for(let n=0;n<6;n++){let i=e[n];if(Fh.x=i.normal.x>0?t.max.x:t.min.x,Fh.y=i.normal.y>0?t.max.y:t.min.y,Fh.z=i.normal.z>0?t.max.z:t.min.z,i.distanceToPoint(Fh)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},M0=new Gt,sl=class r{constructor(){this.coordinateSystem=Wn,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,n=this._frustums;for(let i=0;i<e.length;i++){let s=e[i];M0.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse),n[i]===void 0&&(n[i]=new Vi),n[i].setFromProjectionMatrix(M0,s.coordinateSystem,s.reversedDepth)}return this._count=e.length,this}intersectsObject(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,n=t._frustums;for(let i=0;i<t._count;i++)e[i]===void 0&&(e[i]=new Vi),e[i].copy(n[i]);return this._count=t._count,this}clone(){return new r().copy(this)}};function Sd(r,t){return r-t}function Gv(r,t){return r.z-t.z}function Vv(r,t){return t.z-r.z}var Ud=class{constructor(){this.index=0,this.pool=[],this.list=[]}push(t,e,n,i){let s=this.pool,a=this.list;this.index>=s.length&&s.push({start:-1,count:-1,z:-1,index:-1});let o=s[this.index];a.push(o),this.index++,o.start=t,o.count=e,o.z=n,o.index=i}reset(){this.list.length=0,this.index=0}},Gn=new Gt,Wv=new ct(1,1,1),Xv=new Vi,qv=new sl,Uh=new $e,rs=new tn,Fo=new I,S0=new I,Yv=new I,bd=new Ud,wn=new ne,Oh=[];function Zv(r,t,e=0){let n=t.itemSize;if(r.isInterleavedBufferAttribute||r.array.constructor!==t.array.constructor){let i=r.count;for(let s=0;s<i;s++)for(let a=0;a<n;a++)t.setComponent(s+e,a,r.getComponent(s,a))}else t.array.set(r.array,e*n);t.needsUpdate=!0}function ss(r,t){if(r.constructor!==t.constructor){let e=Math.min(r.length,t.length);for(let n=0;n<e;n++)t[n]=r[n]}else{let e=Math.min(r.length,t.length);t.set(new r.constructor(r.buffer,0,e))}}var al=class extends ne{constructor(t,e,n=e*2,i){super(new Dt,i),this.isBatchedMesh=!0,this.perObjectFrustumCulled=!0,this.sortObjects=!0,this.boundingBox=null,this.boundingSphere=null,this.customSort=null,this._instanceInfo=[],this._geometryInfo=[],this._availableInstanceIds=[],this._availableGeometryIds=[],this._nextIndexStart=0,this._nextVertexStart=0,this._geometryCount=0,this._visibilityChanged=!0,this._geometryInitialized=!1,this._maxInstanceCount=t,this._maxVertexCount=e,this._maxIndexCount=n,this._multiDrawCounts=new Int32Array(t),this._multiDrawStarts=new Int32Array(t),this._multiDrawCount=0,this._multiDrawBytesPerElement=1,this._matricesTexture=null,this._indirectTexture=null,this._colorsTexture=null,this._initMatricesTexture(),this._initIndirectTexture()}get maxInstanceCount(){return this._maxInstanceCount}get instanceCount(){return this._instanceInfo.length-this._availableInstanceIds.length}get unusedVertexCount(){return this._maxVertexCount-this._nextVertexStart}get unusedIndexCount(){return this._maxIndexCount-this._nextIndexStart}_initMatricesTexture(){let t=Math.sqrt(this._maxInstanceCount*4);t=Math.ceil(t/4)*4,t=Math.max(t,4);let e=new Float32Array(t*t*4),n=new xn(e,t,t,nn,en);this._matricesTexture=n}_initIndirectTexture(){let t=Math.sqrt(this._maxInstanceCount);t=Math.ceil(t);let e=new Uint32Array(t*t),n=new xn(e,t,t,ro,ii);this._indirectTexture=n}_initColorsTexture(){let t=Math.sqrt(this._maxInstanceCount);t=Math.ceil(t);let e=new Float32Array(t*t*4).fill(1),n=new xn(e,t,t,nn,en);n.colorSpace=se.workingColorSpace,this._colorsTexture=n}_initializeGeometry(t){let e=this.geometry,n=this._maxVertexCount,i=this._maxIndexCount;if(this._geometryInitialized===!1){for(let s in t.attributes){let a=t.getAttribute(s),{array:o,itemSize:l,normalized:c}=a,h=new o.constructor(n*l),f=new ae(h,l,c);e.setAttribute(s,f)}if(t.getIndex()!==null){let s=n>65535?new Uint32Array(i):new Uint16Array(i);e.setIndex(new ae(s,1))}this._geometryInitialized=!0}}_validateGeometry(t){let e=this.geometry;if(!!t.getIndex()!=!!e.getIndex())throw new Error('THREE.BatchedMesh: All geometries must consistently have "index".');for(let n in e.attributes){if(!t.hasAttribute(n))throw new Error(`THREE.BatchedMesh: Added geometry missing "${n}". All geometries must have consistent attributes.`);let i=t.getAttribute(n),s=e.getAttribute(n);if(i.itemSize!==s.itemSize||i.normalized!==s.normalized)throw new Error("THREE.BatchedMesh: All attributes must have a consistent itemSize and normalized value.")}}validateInstanceId(t){let e=this._instanceInfo;if(t<0||t>=e.length||e[t].active===!1)throw new Error(`THREE.BatchedMesh: Invalid instanceId ${t}. Instance is either out of range or has been deleted.`)}validateGeometryId(t){let e=this._geometryInfo;if(t<0||t>=e.length||e[t].active===!1)throw new Error(`THREE.BatchedMesh: Invalid geometryId ${t}. Geometry is either out of range or has been deleted.`)}setCustomSort(t){return this.customSort=t,this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new $e);let t=this.boundingBox,e=this._instanceInfo;t.makeEmpty();for(let n=0,i=e.length;n<i;n++){if(e[n].active===!1)continue;let s=e[n].geometryIndex;this.getMatrixAt(n,Gn),this.getBoundingBoxAt(s,Uh).applyMatrix4(Gn),t.union(Uh)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new tn);let t=this.boundingSphere,e=this._instanceInfo;t.makeEmpty();for(let n=0,i=e.length;n<i;n++){if(e[n].active===!1)continue;let s=e[n].geometryIndex;this.getMatrixAt(n,Gn),this.getBoundingSphereAt(s,rs).applyMatrix4(Gn),t.union(rs)}}addInstance(t){if(this._instanceInfo.length>=this.maxInstanceCount&&this._availableInstanceIds.length===0)throw new Error("THREE.BatchedMesh: Maximum item count reached.");let n={visible:!0,active:!0,geometryIndex:t},i=null;this._availableInstanceIds.length>0?(this._availableInstanceIds.sort(Sd),i=this._availableInstanceIds.shift(),this._instanceInfo[i]=n):(i=this._instanceInfo.length,this._instanceInfo.push(n));let s=this._matricesTexture;Gn.identity().toArray(s.image.data,i*16),s.needsUpdate=!0;let a=this._colorsTexture;return a&&(Wv.toArray(a.image.data,i*4),a.needsUpdate=!0),this._visibilityChanged=!0,i}addGeometry(t,e=-1,n=-1){this._initializeGeometry(t),this._validateGeometry(t);let i={vertexStart:-1,vertexCount:-1,reservedVertexCount:-1,indexStart:-1,indexCount:-1,reservedIndexCount:-1,start:-1,count:-1,boundingBox:null,boundingSphere:null,active:!0},s=this._geometryInfo;i.vertexStart=this._nextVertexStart,i.reservedVertexCount=e===-1?t.getAttribute("position").count:e;let a=t.getIndex();if(a!==null&&(i.indexStart=this._nextIndexStart,i.reservedIndexCount=n===-1?a.count:n),i.indexStart!==-1&&i.indexStart+i.reservedIndexCount>this._maxIndexCount||i.vertexStart+i.reservedVertexCount>this._maxVertexCount)throw new Error("THREE.BatchedMesh: Reserved space request exceeds the maximum buffer size.");let l;return this._availableGeometryIds.length>0?(this._availableGeometryIds.sort(Sd),l=this._availableGeometryIds.shift(),s[l]=i):(l=this._geometryCount,this._geometryCount++,s.push(i)),this.setGeometryAt(l,t),this._nextIndexStart=i.indexStart+i.reservedIndexCount,this._nextVertexStart=i.vertexStart+i.reservedVertexCount,l}setGeometryAt(t,e){if(t>=this._geometryCount)throw new Error("THREE.BatchedMesh: Maximum geometry count reached.");this._validateGeometry(e);let n=this.geometry,i=n.getIndex()!==null,s=n.getIndex(),a=e.getIndex(),o=this._geometryInfo[t];if(i&&a.count>o.reservedIndexCount||e.attributes.position.count>o.reservedVertexCount)throw new Error("THREE.BatchedMesh: Reserved space not large enough for provided geometry.");let l=o.vertexStart,c=o.reservedVertexCount;o.vertexCount=e.getAttribute("position").count;for(let h in n.attributes){let f=e.getAttribute(h),u=n.getAttribute(h);Zv(f,u,l);let d=f.itemSize;for(let p=f.count,v=c;p<v;p++){let g=l+p;for(let m=0;m<d;m++)u.setComponent(g,m,0)}u.needsUpdate=!0,u.addUpdateRange(l*d,c*d)}if(i){let h=o.indexStart,f=o.reservedIndexCount;o.indexCount=e.getIndex().count;for(let u=0;u<a.count;u++)s.setX(h+u,l+a.getX(u));for(let u=a.count,d=f;u<d;u++)s.setX(h+u,l);s.needsUpdate=!0,s.addUpdateRange(h,o.reservedIndexCount)}return o.start=i?o.indexStart:o.vertexStart,o.count=i?o.indexCount:o.vertexCount,o.boundingBox=null,e.boundingBox!==null&&(o.boundingBox=e.boundingBox.clone()),o.boundingSphere=null,e.boundingSphere!==null&&(o.boundingSphere=e.boundingSphere.clone()),this._visibilityChanged=!0,t}deleteGeometry(t){let e=this._geometryInfo;if(t>=e.length||e[t].active===!1)return this;let n=this._instanceInfo;for(let i=0,s=n.length;i<s;i++)n[i].active&&n[i].geometryIndex===t&&this.deleteInstance(i);return e[t].active=!1,this._availableGeometryIds.push(t),this._visibilityChanged=!0,this}deleteInstance(t){return this.validateInstanceId(t),this._instanceInfo[t].active=!1,this._availableInstanceIds.push(t),this._visibilityChanged=!0,this}optimize(){let t=0,e=0,n=this._geometryInfo,i=n.map((a,o)=>o).sort((a,o)=>n[a].vertexStart-n[o].vertexStart),s=this.geometry;for(let a=0,o=n.length;a<o;a++){let l=i[a],c=n[l];if(c.active!==!1){if(s.index!==null){if(c.indexStart!==e){let{indexStart:h,vertexStart:f,reservedIndexCount:u}=c,d=s.index,p=d.array,v=t-f;for(let g=h;g<h+u;g++)p[g]=p[g]+v;d.array.copyWithin(e,h,h+u),d.addUpdateRange(e,u),d.needsUpdate=!0,c.indexStart=e}e+=c.reservedIndexCount}if(c.vertexStart!==t){let{vertexStart:h,reservedVertexCount:f}=c,u=s.attributes;for(let d in u){let p=u[d],{array:v,itemSize:g}=p;v.copyWithin(t*g,h*g,(h+f)*g),p.addUpdateRange(t*g,f*g),p.needsUpdate=!0}c.vertexStart=t}t+=c.reservedVertexCount,c.start=s.index?c.indexStart:c.vertexStart}}return this._nextIndexStart=e,this._nextVertexStart=t,this._visibilityChanged=!0,this}getBoundingBoxAt(t,e){if(t>=this._geometryCount)return null;let n=this.geometry,i=this._geometryInfo[t];if(i.boundingBox===null){let s=new $e,a=n.index,o=n.attributes.position;for(let l=i.start,c=i.start+i.count;l<c;l++){let h=l;a&&(h=a.getX(h)),s.expandByPoint(Fo.fromBufferAttribute(o,h))}i.boundingBox=s}return e.copy(i.boundingBox),e}getBoundingSphereAt(t,e){if(t>=this._geometryCount)return null;let n=this.geometry,i=this._geometryInfo[t];if(i.boundingSphere===null){let s=new tn;this.getBoundingBoxAt(t,Uh),Uh.getCenter(s.center);let a=n.index,o=n.attributes.position,l=0;for(let c=i.start,h=i.start+i.count;c<h;c++){let f=c;a&&(f=a.getX(f)),Fo.fromBufferAttribute(o,f),l=Math.max(l,s.center.distanceToSquared(Fo))}s.radius=Math.sqrt(l),i.boundingSphere=s}return e.copy(i.boundingSphere),e}setMatrixAt(t,e){this.validateInstanceId(t);let n=this._matricesTexture,i=this._matricesTexture.image.data;return e.toArray(i,t*16),n.needsUpdate=!0,this}getMatrixAt(t,e){return this.validateInstanceId(t),e.fromArray(this._matricesTexture.image.data,t*16)}setColorAt(t,e){return this.validateInstanceId(t),this._colorsTexture===null&&this._initColorsTexture(),e.toArray(this._colorsTexture.image.data,t*4),this._colorsTexture.needsUpdate=!0,this}getColorAt(t,e){return this.validateInstanceId(t),this._colorsTexture===null?e.isVector4?e.set(1,1,1,1):e.setRGB(1,1,1):e.fromArray(this._colorsTexture.image.data,t*4)}setVisibleAt(t,e){return this.validateInstanceId(t),this._instanceInfo[t].visible===e?this:(this._instanceInfo[t].visible=e,this._visibilityChanged=!0,this)}getVisibleAt(t){return this.validateInstanceId(t),this._instanceInfo[t].visible}setGeometryIdAt(t,e){return this.validateInstanceId(t),this.validateGeometryId(e),this._instanceInfo[t].geometryIndex=e,this._visibilityChanged=!0,this}getGeometryIdAt(t){return this.validateInstanceId(t),this._instanceInfo[t].geometryIndex}getGeometryRangeAt(t,e={}){this.validateGeometryId(t);let n=this._geometryInfo[t];return e.vertexStart=n.vertexStart,e.vertexCount=n.vertexCount,e.reservedVertexCount=n.reservedVertexCount,e.indexStart=n.indexStart,e.indexCount=n.indexCount,e.reservedIndexCount=n.reservedIndexCount,e.start=n.start,e.count=n.count,e}setInstanceCount(t){let e=this._availableInstanceIds,n=this._instanceInfo;for(e.sort(Sd);e[e.length-1]===n.length-1;)n.pop(),e.pop();if(t<n.length)throw new Error(`THREE.BatchedMesh: Instance ids outside the range ${t} are being used. Cannot shrink instance count.`);let i=new Int32Array(t),s=new Int32Array(t);ss(this._multiDrawCounts,i),ss(this._multiDrawStarts,s),this._multiDrawCounts=i,this._multiDrawStarts=s,this._maxInstanceCount=t;let a=this._indirectTexture,o=this._matricesTexture,l=this._colorsTexture;a.dispose(),this._initIndirectTexture(),ss(a.image.data,this._indirectTexture.image.data),o.dispose(),this._initMatricesTexture(),ss(o.image.data,this._matricesTexture.image.data),l&&(l.dispose(),this._initColorsTexture(),ss(l.image.data,this._colorsTexture.image.data))}setGeometrySize(t,e){let n=[...this._geometryInfo].filter(o=>o.active);if(Math.max(...n.map(o=>o.vertexStart+o.reservedVertexCount))>t)throw new Error(`THREE.BatchedMesh: Geometry vertex values are being used outside the range ${e}. Cannot shrink further.`);if(this.geometry.index&&Math.max(...n.map(l=>l.indexStart+l.reservedIndexCount))>e)throw new Error(`THREE.BatchedMesh: Geometry index values are being used outside the range ${e}. Cannot shrink further.`);let s=this.geometry;s.dispose(),this._maxVertexCount=t,this._maxIndexCount=e,this._geometryInitialized&&(this._geometryInitialized=!1,this.geometry=new Dt,this._initializeGeometry(s));let a=this.geometry;s.index&&ss(s.index.array,a.index.array);for(let o in s.attributes)ss(s.attributes[o].array,a.attributes[o].array)}raycast(t,e){let n=this._instanceInfo,i=this._geometryInfo,s=this.matrixWorld,a=this.geometry;wn.material=this.material,wn.geometry.index=a.index,wn.geometry.attributes=a.attributes,wn.geometry.boundingBox===null&&(wn.geometry.boundingBox=new $e),wn.geometry.boundingSphere===null&&(wn.geometry.boundingSphere=new tn);for(let o=0,l=n.length;o<l;o++){if(!n[o].visible||!n[o].active)continue;let c=n[o].geometryIndex,h=i[c];wn.geometry.setDrawRange(h.start,h.count),this.getMatrixAt(o,wn.matrixWorld).premultiply(s),this.getBoundingBoxAt(c,wn.geometry.boundingBox),this.getBoundingSphereAt(c,wn.geometry.boundingSphere),wn.raycast(t,Oh);for(let f=0,u=Oh.length;f<u;f++){let d=Oh[f];d.object=this,d.batchId=o,e.push(d)}Oh.length=0}wn.material=null,wn.geometry.index=null,wn.geometry.attributes={},wn.geometry.setDrawRange(0,1/0)}copy(t){return super.copy(t),this.geometry=t.geometry.clone(),this.perObjectFrustumCulled=t.perObjectFrustumCulled,this.sortObjects=t.sortObjects,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this._geometryInfo=t._geometryInfo.map(e=>({...e,boundingBox:e.boundingBox!==null?e.boundingBox.clone():null,boundingSphere:e.boundingSphere!==null?e.boundingSphere.clone():null})),this._instanceInfo=t._instanceInfo.map(e=>({...e})),this._availableInstanceIds=t._availableInstanceIds.slice(),this._availableGeometryIds=t._availableGeometryIds.slice(),this._nextIndexStart=t._nextIndexStart,this._nextVertexStart=t._nextVertexStart,this._geometryCount=t._geometryCount,this._maxInstanceCount=t._maxInstanceCount,this._maxVertexCount=t._maxVertexCount,this._maxIndexCount=t._maxIndexCount,this._geometryInitialized=t._geometryInitialized,this._multiDrawCounts=t._multiDrawCounts.slice(),this._multiDrawStarts=t._multiDrawStarts.slice(),this._multiDrawBytesPerElement=t._multiDrawBytesPerElement,this._indirectTexture=t._indirectTexture.clone(),this._indirectTexture.image.data=this._indirectTexture.image.data.slice(),this._matricesTexture=t._matricesTexture.clone(),this._matricesTexture.image.data=this._matricesTexture.image.data.slice(),this._colorsTexture!==null&&(this._colorsTexture=t._colorsTexture.clone(),this._colorsTexture.image.data=this._colorsTexture.image.data.slice()),this}dispose(){super.dispose(),this.geometry.dispose(),this._matricesTexture.dispose(),this._matricesTexture=null,this._indirectTexture.dispose(),this._indirectTexture=null,this._colorsTexture!==null&&(this._colorsTexture.dispose(),this._colorsTexture=null)}onBeforeRender(t,e,n,i,s){if(!this._visibilityChanged&&!this.perObjectFrustumCulled&&!this.sortObjects)return;let a=i.getIndex(),o=a===null?1:a.array.BYTES_PER_ELEMENT,l=1;s.wireframe&&(l=2,o=i.attributes.position.count>65535?4:2);let c=this._instanceInfo,h=this._multiDrawStarts,f=this._multiDrawCounts,u=this._geometryInfo,d=this.perObjectFrustumCulled,p=this._indirectTexture,v=p.image.data,g=n.isArrayCamera?qv:Xv;d&&(n.isArrayCamera?g.setFromArrayCamera(n):(Gn.multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse).multiply(this.matrixWorld),g.setFromProjectionMatrix(Gn,n.coordinateSystem,n.reversedDepth)));let m=0;if(this.sortObjects){Gn.copy(this.matrixWorld).invert(),Fo.setFromMatrixPosition(n.matrixWorld).applyMatrix4(Gn),S0.set(0,0,-1).transformDirection(n.matrixWorld).transformDirection(Gn);for(let _=0,y=c.length;_<y;_++)if(c[_].visible&&c[_].active){let S=c[_].geometryIndex;this.getMatrixAt(_,Gn),this.getBoundingSphereAt(S,rs).applyMatrix4(Gn);let w=!1;if(d&&(w=!g.intersectsSphere(rs)),!w){let b=u[S],T=Yv.subVectors(rs.center,Fo).dot(S0);bd.push(b.start,b.count,T,_)}}let E=bd.list,x=this.customSort;x===null?E.sort(s.transparent?Vv:Gv):x.call(this,E,n);for(let _=0,y=E.length;_<y;_++){let S=E[_];h[m]=S.start*o*l,f[m]=S.count*l,v[m]=S.index,m++}bd.reset()}else for(let E=0,x=c.length;E<x;E++)if(c[E].visible&&c[E].active){let _=c[E].geometryIndex,y=!1;if(d&&(this.getMatrixAt(E,Gn),this.getBoundingSphereAt(_,rs).applyMatrix4(Gn),y=!g.intersectsSphere(rs)),!y){let S=u[_];h[m]=S.start*o*l,f[m]=S.count*l,v[m]=E,m++}}p.needsUpdate=!0,this._multiDrawCount=m,this._multiDrawBytesPerElement=o,this._visibilityChanged=!1}onBeforeShadow(t,e,n,i,s,a){this.onBeforeRender(t,null,i,s,a)}},dn=class extends rn{constructor(t){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new ct(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.linewidth=t.linewidth,this.linecap=t.linecap,this.linejoin=t.linejoin,this.fog=t.fog,this}},du=new I,pu=new I,b0=new Gt,Uo=new hr,Bh=new tn,Ed=new I,E0=new I,Ri=class extends _e{constructor(t=new Dt,e=new dn){super(),this.isLine=!0,this.type="Line",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,n=[0];for(let i=1,s=e.count;i<s;i++)du.fromBufferAttribute(e,i-1),pu.fromBufferAttribute(e,i),n[i]=n[i-1],n[i]+=du.distanceTo(pu);t.setAttribute("lineDistance",new ht(n,1))}else Tt("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,i=this.matrixWorld,s=t.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Bh.copy(n.boundingSphere),Bh.applyMatrix4(i),Bh.radius+=s,t.ray.intersectsSphere(Bh)===!1)return;b0.copy(i).invert(),Uo.copy(t.ray).applyMatrix4(b0);let o=s/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=this.isLineSegments?2:1,h=n.index,u=n.attributes.position;if(h!==null){let d=Math.max(0,a.start),p=Math.min(h.count,a.start+a.count);for(let v=d,g=p-1;v<g;v+=c){let m=h.getX(v),E=h.getX(v+1),x=zh(this,t,Uo,l,m,E,v);x&&e.push(x)}if(this.isLineLoop){let v=h.getX(p-1),g=h.getX(d),m=zh(this,t,Uo,l,v,g,p-1);m&&e.push(m)}}else{let d=Math.max(0,a.start),p=Math.min(u.count,a.start+a.count);for(let v=d,g=p-1;v<g;v+=c){let m=zh(this,t,Uo,l,v,v+1,v);m&&e.push(m)}if(this.isLineLoop){let v=zh(this,t,Uo,l,p-1,d,p-1);v&&e.push(v)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let i=e[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,a=i.length;s<a;s++){let o=i[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=s}}}}};function zh(r,t,e,n,i,s,a){let o=r.geometry.attributes.position;if(du.fromBufferAttribute(o,i),pu.fromBufferAttribute(o,s),e.distanceSqToSegment(du,pu,Ed,E0)>n)return;Ed.applyMatrix4(r.matrixWorld);let c=t.ray.origin.distanceTo(Ed);if(!(c<t.near||c>t.far))return{distance:c,point:E0.clone().applyMatrix4(r.matrixWorld),index:a,face:null,faceIndex:null,barycoord:null,object:r}}var w0=new I,T0=new I,ti=class extends Ri{constructor(t,e){super(t,e),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,n=[];for(let i=0,s=e.count;i<s;i+=2)w0.fromBufferAttribute(e,i),T0.fromBufferAttribute(e,i+1),n[i]=i===0?0:n[i-1],n[i+1]=n[i]+w0.distanceTo(T0);t.setAttribute("lineDistance",new ht(n,1))}else Tt("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}},ol=class extends Ri{constructor(t,e){super(t,e),this.isLineLoop=!0,this.type="LineLoop"}},Pa=class extends rn{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new ct(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},A0=new Gt,Od=new hr,Hh=new tn,kh=new I,ys=class extends _e{constructor(t=new Dt,e=new Pa){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,i=this.matrixWorld,s=t.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Hh.copy(n.boundingSphere),Hh.applyMatrix4(i),Hh.radius+=s,t.ray.intersectsSphere(Hh)===!1)return;A0.copy(i).invert(),Od.copy(t.ray).applyMatrix4(A0);let o=s/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=n.index,f=n.attributes.position;if(c!==null){let u=Math.max(0,a.start),d=Math.min(c.count,a.start+a.count);for(let p=u,v=d;p<v;p++){let g=c.getX(p);kh.fromBufferAttribute(f,g),R0(kh,g,l,i,t,e,this)}}else{let u=Math.max(0,a.start),d=Math.min(f.count,a.start+a.count);for(let p=u,v=d;p<v;p++)kh.fromBufferAttribute(f,p),R0(kh,p,l,i,t,e,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let i=e[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,a=i.length;s<a;s++){let o=i[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=s}}}}};function R0(r,t,e,n,i,s,a){let o=Od.distanceSqToPoint(r);if(o<e){let l=new I;Od.closestPointToPoint(r,l),l.applyMatrix4(n);let c=i.ray.origin.distanceTo(l);if(c<i.near||c>i.far)return;s.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:t,face:null,faceIndex:null,barycoord:null,object:a})}}var ll=class extends We{constructor(t,e,n,i,s=ye,a=ye,o,l,c){super(t,e,n,i,s,a,o,l,c),this.isVideoTexture=!0,this.generateMipmaps=!1,this._requestVideoFrameCallbackId=0;let h=this;function f(){h.needsUpdate=!0,h._requestVideoFrameCallbackId=t.requestVideoFrameCallback(f)}"requestVideoFrameCallback"in t&&(this._requestVideoFrameCallbackId=t.requestVideoFrameCallback(f))}clone(){return new this.constructor(this.image).copy(this)}update(){let t=this.image;"requestVideoFrameCallback"in t===!1&&t.readyState>=t.HAVE_CURRENT_DATA&&(this.needsUpdate=!0)}dispose(){this._requestVideoFrameCallbackId!==0&&(this.source.data.cancelVideoFrameCallback(this._requestVideoFrameCallbackId),this._requestVideoFrameCallbackId=0),super.dispose()}},mu=class extends ll{constructor(t,e,n,i,s,a,o,l){super({},t,e,n,i,s,a,o,l),this.isVideoFrameTexture=!0}update(){}clone(){return new this.constructor().copy(this)}setFrame(t){this.image=t,this.needsUpdate=!0}},gu=class extends We{constructor(t,e){super({width:t,height:e}),this.isFramebufferTexture=!0,this.magFilter=Fe,this.minFilter=Fe,this.generateMipmaps=!1,this.needsUpdate=!0}},Ms=class extends We{constructor(t,e,n,i,s,a,o,l,c,h,f,u){super(null,a,o,l,c,h,i,s,f,u),this.isCompressedTexture=!0,this.image={width:e,height:n},this.mipmaps=t,this.flipY=!1,this.generateMipmaps=!1}},_u=class extends Ms{constructor(t,e,n,i,s,a){super(t,e,n,s,a),this.isCompressedArrayTexture=!0,this.image.depth=i,this.wrapR=Un,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}},xu=class extends Ms{constructor(t,e,n){super(void 0,t[0].width,t[0].height,e,n,Li),this.isCompressedCubeTexture=!0,this.isCubeTexture=!0,this.image=t}},Or=class extends We{constructor(t=[],e=Li,n,i,s,a,o,l,c,h){super(t,e,n,i,s,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},fi=class extends We{constructor(t,e,n,i,s,a,o,l,c){super(t,e,n,i,s,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},vu=class extends We{constructor(t,e,n,i,s,a,o,l,c){super(t,e,n,i,s,a,o,l,c),this.isHTMLTexture=!0,this.generateMipmaps=!1,this.needsUpdate=!0;let h=t?t.parentNode:null;h!==null&&"requestPaint"in h&&(h.onpaint=()=>{this.needsUpdate=!0},h.requestPaint())}dispose(){let t=this.image?this.image.parentNode:null;t!==null&&"onpaint"in t&&(t.onpaint=null),super.dispose()}},Ci=class extends We{constructor(t,e,n=ii,i,s,a,o=Fe,l=Fe,c,h=wi,f=1){if(h!==wi&&h!==gr)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let u={width:t,height:e,depth:f};super(u,i,s,a,o,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new hi(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},cl=class extends Ci{constructor(t,e=ii,n=Li,i,s,a=Fe,o=Fe,l,c=wi){let h={width:t,height:t,depth:1},f=[h,h,h,h,h,h];super(t,t,e,n,i,s,a,o,l,c),this.image=f,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},Ia=class extends We{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},Xe=class r extends Dt{constructor(t=1,e=1,n=1,i=1,s=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:i,heightSegments:s,depthSegments:a};let o=this;i=Math.floor(i),s=Math.floor(s),a=Math.floor(a);let l=[],c=[],h=[],f=[],u=0,d=0;p("z","y","x",-1,-1,n,e,t,a,s,0),p("z","y","x",1,-1,n,e,-t,a,s,1),p("x","z","y",1,1,t,n,e,i,a,2),p("x","z","y",1,-1,t,n,-e,i,a,3),p("x","y","z",1,-1,t,e,n,i,s,4),p("x","y","z",-1,-1,t,e,-n,i,s,5),this.setIndex(l),this.setAttribute("position",new ht(c,3)),this.setAttribute("normal",new ht(h,3)),this.setAttribute("uv",new ht(f,2));function p(v,g,m,E,x,_,y,S,w,b,T){let P=_/w,D=y/b,U=_/2,O=y/2,N=S/2,k=w+1,J=b+1,Z=0,ut=0,j=new I;for(let at=0;at<J;at++){let ot=at*D-O;for(let Ht=0;Ht<k;Ht++){let Ft=Ht*P-U;j[v]=Ft*E,j[g]=ot*x,j[m]=N,c.push(j.x,j.y,j.z),j[v]=0,j[g]=0,j[m]=S>0?1:-1,h.push(j.x,j.y,j.z),f.push(Ht/w),f.push(1-at/b),Z+=1}}for(let at=0;at<b;at++)for(let ot=0;ot<w;ot++){let Ht=u+ot+k*at,Ft=u+ot+k*(at+1),fe=u+(ot+1)+k*(at+1),te=u+(ot+1)+k*at;l.push(Ht,Ft,te),l.push(Ft,fe,te),ut+=6}o.addGroup(d,ut,T),d+=ut,u+=Z}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},hl=class r extends Dt{constructor(t=1,e=1,n=4,i=8,s=1){super(),this.type="CapsuleGeometry",this.parameters={radius:t,height:e,capSegments:n,radialSegments:i,heightSegments:s},e=Math.max(0,e),n=Math.max(1,Math.floor(n)),i=Math.max(3,Math.floor(i)),s=Math.max(1,Math.floor(s));let a=[],o=[],l=[],c=[],h=e/2,f=Math.PI/2*t,u=e,d=2*f+u,p=n*2+s,v=i+1,g=new I,m=new I;for(let E=0;E<=p;E++){let x=0,_=0,y=0,S=0;if(E<=n){let T=E/n,P=T*Math.PI/2;_=-h-t*Math.cos(P),y=t*Math.sin(P),S=-t*Math.cos(P),x=T*f}else if(E<=n+s){let T=(E-n)/s;_=-h+T*e,y=t,S=0,x=f+T*u}else{let T=(E-n-s)/n,P=T*Math.PI/2;_=h+t*Math.sin(P),y=t*Math.cos(P),S=t*Math.sin(P),x=f+u+T*f}let w=Math.max(0,Math.min(1,x/d)),b=0;E===0?b=.5/i:E===p&&(b=-.5/i);for(let T=0;T<=i;T++){let P=T/i,D=P*Math.PI*2,U=Math.sin(D),O=Math.cos(D);m.x=-y*O,m.y=_,m.z=y*U,o.push(m.x,m.y,m.z),g.set(-y*O,S,y*U),g.normalize(),l.push(g.x,g.y,g.z),c.push(P+b,w)}if(E>0){let T=(E-1)*v;for(let P=0;P<i;P++){let D=T+P,U=T+P+1,O=E*v+P,N=E*v+P+1;a.push(D,U,O),a.push(U,N,O)}}}this.setIndex(a),this.setAttribute("position",new ht(o,3)),this.setAttribute("normal",new ht(l,3)),this.setAttribute("uv",new ht(c,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.height,t.capSegments,t.radialSegments,t.heightSegments)}},ul=class r extends Dt{constructor(t=1,e=32,n=0,i=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:t,segments:e,thetaStart:n,thetaLength:i},e=Math.max(3,e);let s=[],a=[],o=[],l=[],c=new I,h=new it;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let f=0,u=3;f<=e;f++,u+=3){let d=n+f/e*i;c.x=t*Math.cos(d),c.y=t*Math.sin(d),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[u]/t+1)/2,h.y=(a[u+1]/t+1)/2,l.push(h.x,h.y)}for(let f=1;f<=e;f++)s.push(f,f+1,0);this.setIndex(s),this.setAttribute("position",new ht(a,3)),this.setAttribute("normal",new ht(o,3)),this.setAttribute("uv",new ht(l,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.segments,t.thetaStart,t.thetaLength)}},pn=class r extends Dt{constructor(t=1,e=1,n=1,i=32,s=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:n,radialSegments:i,heightSegments:s,openEnded:a,thetaStart:o,thetaLength:l};let c=this;i=Math.floor(i),s=Math.floor(s);let h=[],f=[],u=[],d=[],p=0,v=[],g=n/2,m=0;E(),a===!1&&(t>0&&x(!0),e>0&&x(!1)),this.setIndex(h),this.setAttribute("position",new ht(f,3)),this.setAttribute("normal",new ht(u,3)),this.setAttribute("uv",new ht(d,2));function E(){let _=new I,y=new I,S=0,w=(e-t)/n;for(let b=0;b<=s;b++){let T=[],P=b/s,D=P*(e-t)+t;for(let U=0;U<=i;U++){let O=U/i,N=O*l+o,k=Math.sin(N),J=Math.cos(N);y.x=D*k,y.y=-P*n+g,y.z=D*J,f.push(y.x,y.y,y.z),_.set(k,w,J).normalize(),u.push(_.x,_.y,_.z),d.push(O,1-P),T.push(p++)}v.push(T)}for(let b=0;b<i;b++)for(let T=0;T<s;T++){let P=v[T][b],D=v[T+1][b],U=v[T+1][b+1],O=v[T][b+1];(t>0||T!==0)&&(h.push(P,D,O),S+=3),(e>0||T!==s-1)&&(h.push(D,U,O),S+=3)}c.addGroup(m,S,0),m+=S}function x(_){let y=p,S=new it,w=new I,b=0,T=_===!0?t:e,P=_===!0?1:-1;for(let U=1;U<=i;U++)f.push(0,g*P,0),u.push(0,P,0),d.push(.5,.5),p++;let D=p;for(let U=0;U<=i;U++){let N=U/i*l+o,k=Math.cos(N),J=Math.sin(N);w.x=T*J,w.y=g*P,w.z=T*k,f.push(w.x,w.y,w.z),u.push(0,P,0),S.x=k*.5+.5,S.y=J*.5*P+.5,d.push(S.x,S.y),p++}for(let U=0;U<i;U++){let O=y+U,N=D+U;_===!0?h.push(N,N+1,O):h.push(N+1,N,O),b+=3}c.addGroup(m,b,_===!0?1:2),m+=b}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},di=class r extends pn{constructor(t=1,e=1,n=32,i=1,s=!1,a=0,o=Math.PI*2){super(0,t,e,n,i,s,a,o),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:n,heightSegments:i,openEnded:s,thetaStart:a,thetaLength:o}}static fromJSON(t){return new r(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},ur=class r extends Dt{constructor(t=[],e=[],n=1,i=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:n,detail:i};let s=[],a=[];o(i),c(n),h(),this.setAttribute("position",new ht(s,3)),this.setAttribute("normal",new ht(s.slice(),3)),this.setAttribute("uv",new ht(a,2)),i===0?this.computeVertexNormals():this.normalizeNormals();function o(E){let x=new I,_=new I,y=new I;for(let S=0;S<e.length;S+=3)d(e[S+0],x),d(e[S+1],_),d(e[S+2],y),l(x,_,y,E)}function l(E,x,_,y){let S=y+1,w=[];for(let b=0;b<=S;b++){w[b]=[];let T=E.clone().lerp(_,b/S),P=x.clone().lerp(_,b/S),D=S-b;for(let U=0;U<=D;U++)U===0&&b===S?w[b][U]=T:w[b][U]=T.clone().lerp(P,U/D)}for(let b=0;b<S;b++)for(let T=0;T<2*(S-b)-1;T++){let P=Math.floor(T/2);T%2===0?(u(w[b][P+1]),u(w[b+1][P]),u(w[b][P])):(u(w[b][P+1]),u(w[b+1][P+1]),u(w[b+1][P]))}}function c(E){let x=new I;for(let _=0;_<s.length;_+=3)x.x=s[_+0],x.y=s[_+1],x.z=s[_+2],x.normalize().multiplyScalar(E),s[_+0]=x.x,s[_+1]=x.y,s[_+2]=x.z}function h(){let E=new I;for(let x=0;x<s.length;x+=3){E.x=s[x+0],E.y=s[x+1],E.z=s[x+2];let _=g(E)/2/Math.PI+.5,y=m(E)/Math.PI+.5;a.push(_,1-y)}p(),f()}function f(){for(let E=0;E<a.length;E+=6){let x=a[E+0],_=a[E+2],y=a[E+4],S=Math.max(x,_,y),w=Math.min(x,_,y);S>.9&&w<.1&&(x<.2&&(a[E+0]+=1),_<.2&&(a[E+2]+=1),y<.2&&(a[E+4]+=1))}}function u(E){s.push(E.x,E.y,E.z)}function d(E,x){let _=E*3;x.x=t[_+0],x.y=t[_+1],x.z=t[_+2]}function p(){let E=new I,x=new I,_=new I,y=new I,S=new it,w=new it,b=new it;for(let T=0,P=0;T<s.length;T+=9,P+=6){E.set(s[T+0],s[T+1],s[T+2]),x.set(s[T+3],s[T+4],s[T+5]),_.set(s[T+6],s[T+7],s[T+8]),S.set(a[P+0],a[P+1]),w.set(a[P+2],a[P+3]),b.set(a[P+4],a[P+5]),y.copy(E).add(x).add(_).divideScalar(3);let D=g(y);v(S,P+0,E,D),v(w,P+2,x,D),v(b,P+4,_,D)}}function v(E,x,_,y){y<0&&E.x===1&&(a[x]=E.x-1),_.x===0&&_.z===0&&(a[x]=y/2/Math.PI+.5)}function g(E){return Math.atan2(E.z,-E.x)}function m(E){return Math.atan2(-E.y,Math.sqrt(E.x*E.x+E.z*E.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.vertices,t.indices,t.radius,t.detail)}},fl=class r extends ur{constructor(t=1,e=0){let n=(1+Math.sqrt(5))/2,i=1/n,s=[-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-i,-n,0,-i,n,0,i,-n,0,i,n,-i,-n,0,-i,n,0,i,-n,0,i,n,0,-n,0,-i,n,0,-i,-n,0,i,n,0,i],a=[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9];super(s,a,t,e),this.type="DodecahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new r(t.radius,t.detail)}},Gh=new I,Vh=new I,wd=new I,Wh=new bi,dl=class extends Dt{constructor(t=null,e=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:t,thresholdAngle:e},t!==null){let i=Math.pow(10,4),s=Math.cos(fs*e),a=t.getIndex(),o=t.getAttribute("position"),l=a?a.count:o.count,c=[0,0,0],h=["a","b","c"],f=new Array(3),u={},d=[];for(let p=0;p<l;p+=3){a?(c[0]=a.getX(p),c[1]=a.getX(p+1),c[2]=a.getX(p+2)):(c[0]=p,c[1]=p+1,c[2]=p+2);let{a:v,b:g,c:m}=Wh;if(v.fromBufferAttribute(o,c[0]),g.fromBufferAttribute(o,c[1]),m.fromBufferAttribute(o,c[2]),Wh.getNormal(wd),f[0]=`${Math.round(v.x*i)},${Math.round(v.y*i)},${Math.round(v.z*i)}`,f[1]=`${Math.round(g.x*i)},${Math.round(g.y*i)},${Math.round(g.z*i)}`,f[2]=`${Math.round(m.x*i)},${Math.round(m.y*i)},${Math.round(m.z*i)}`,!(f[0]===f[1]||f[1]===f[2]||f[2]===f[0]))for(let E=0;E<3;E++){let x=(E+1)%3,_=f[E],y=f[x],S=Wh[h[E]],w=Wh[h[x]],b=`${_}_${y}`,T=`${y}_${_}`;T in u&&u[T]?(wd.dot(u[T].normal)<=s&&(d.push(S.x,S.y,S.z),d.push(w.x,w.y,w.z)),u[T]=null):b in u||(u[b]={index0:c[E],index1:c[x],normal:wd.clone()})}}for(let p in u)if(u[p]){let{index0:v,index1:g}=u[p];Gh.fromBufferAttribute(o,v),Vh.fromBufferAttribute(o,g),d.push(Gh.x,Gh.y,Gh.z),d.push(Vh.x,Vh.y,Vh.z)}this.setAttribute("position",new ht(d,3))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}},Zn=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){Tt("Curve: .getPoint() not implemented.")}getPointAt(t,e){let n=this.getUtoTmapping(t);return this.getPoint(n,e)}getPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return e}getSpacedPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPointAt(n/t));return e}getLength(){let t=this.getLengths();return t[t.length-1]}getLengths(t=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===t+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let e=[],n,i=this.getPoint(0),s=0;e.push(0);for(let a=1;a<=t;a++)n=this.getPoint(a/t),s+=n.distanceTo(i),e.push(s),i=n;return this.cacheArcLengths=e,e}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(t,e=null){let n=this.getLengths(),i=0,s=n.length,a;e?a=e:a=t*n[s-1];let o=0,l=s-1,c;for(;o<=l;)if(i=Math.floor(o+(l-o)/2),c=n[i]-a,c<0)o=i+1;else if(c>0)l=i-1;else{l=i;break}if(i=l,n[i]===a)return i/(s-1);let h=n[i],u=n[i+1]-h,d=(a-h)/u;return(i+d)/(s-1)}getTangent(t,e){let i=t-1e-4,s=t+1e-4;i<0&&(i=0),s>1&&(s=1);let a=this.getPoint(i),o=this.getPoint(s),l=e||(a.isVector2?new it:new I);return l.copy(o).sub(a).normalize(),l}getTangentAt(t,e){let n=this.getUtoTmapping(t);return this.getTangent(n,e)}computeFrenetFrames(t,e=!1){let n=new I,i=[],s=[],a=[],o=new I,l=new Gt;for(let d=0;d<=t;d++){let p=d/t;i[d]=this.getTangentAt(p,new I)}s[0]=new I,a[0]=new I;let c=Number.MAX_VALUE,h=Math.abs(i[0].x),f=Math.abs(i[0].y),u=Math.abs(i[0].z);h<=c&&(c=h,n.set(1,0,0)),f<=c&&(c=f,n.set(0,1,0)),u<=c&&n.set(0,0,1),o.crossVectors(i[0],n).normalize(),s[0].crossVectors(i[0],o),a[0].crossVectors(i[0],s[0]);for(let d=1;d<=t;d++){if(s[d]=s[d-1].clone(),a[d]=a[d-1].clone(),o.crossVectors(i[d-1],i[d]),o.length()>Number.EPSILON){o.normalize();let p=Math.acos(Jt(i[d-1].dot(i[d]),-1,1));s[d].applyMatrix4(l.makeRotationAxis(o,p))}a[d].crossVectors(i[d],s[d])}if(e===!0){let d=Math.acos(Jt(s[0].dot(s[t]),-1,1));d/=t,i[0].dot(o.crossVectors(s[0],s[t]))>0&&(d=-d);for(let p=1;p<=t;p++)s[p].applyMatrix4(l.makeRotationAxis(i[p],d*p)),a[p].crossVectors(i[p],s[p])}return{tangents:i,normals:s,binormals:a}}clone(){return new this.constructor().copy(this)}copy(t){return this.arcLengthDivisions=t.arcLengthDivisions,this}toJSON(){let t={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return t.arcLengthDivisions=this.arcLengthDivisions,t.type=this.type,t}fromJSON(t){return this.arcLengthDivisions=t.arcLengthDivisions,this}},Ss=class extends Zn{constructor(t=0,e=0,n=1,i=1,s=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=t,this.aY=e,this.xRadius=n,this.yRadius=i,this.aStartAngle=s,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(t,e=new it){let n=e,i=Math.PI*2,s=this.aEndAngle-this.aStartAngle,a=Math.abs(s)<Number.EPSILON;for(;s<0;)s+=i;for(;s>i;)s-=i;s<Number.EPSILON&&(a?s=0:s=i),this.aClockwise===!0&&!a&&(s===i?s=-i:s=s-i);let o=this.aStartAngle+t*s,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),f=Math.sin(this.aRotation),u=l-this.aX,d=c-this.aY;l=u*h-d*f+this.aX,c=u*f+d*h+this.aY}return n.set(l,c)}copy(t){return super.copy(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}toJSON(){let t=super.toJSON();return t.aX=this.aX,t.aY=this.aY,t.xRadius=this.xRadius,t.yRadius=this.yRadius,t.aStartAngle=this.aStartAngle,t.aEndAngle=this.aEndAngle,t.aClockwise=this.aClockwise,t.aRotation=this.aRotation,t}fromJSON(t){return super.fromJSON(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}},pl=class extends Ss{constructor(t,e,n,i,s,a){super(t,e,n,n,i,s,a),this.isArcCurve=!0,this.type="ArcCurve"}};function Dp(){let r=0,t=0,e=0,n=0;function i(s,a,o,l){r=s,t=o,e=-3*s+3*a-2*o-l,n=2*s-2*a+o+l}return{initCatmullRom:function(s,a,o,l,c){i(a,o,c*(o-s),c*(l-a))},initNonuniformCatmullRom:function(s,a,o,l,c,h,f){let u=(a-s)/c-(o-s)/(c+h)+(o-a)/h,d=(o-a)/h-(l-a)/(h+f)+(l-o)/f;u*=h,d*=h,i(a,o,u,d)},calc:function(s){let a=s*s,o=a*s;return r+t*s+e*a+n*o}}}var C0=new I,P0=new I,Td=new Dp,Ad=new Dp,Rd=new Dp,bs=class extends Zn{constructor(t=[],e=!1,n="centripetal",i=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=t,this.closed=e,this.curveType=n,this.tension=i}getPoint(t,e=new I){let n=e,i=this.points,s=i.length,a=(s-(this.closed?0:1))*t,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/s)+1)*s:l===0&&o===s-1&&(o=s-2,l=1);let c,h;this.closed||o>0?c=i[(o-1)%s]:(P0.subVectors(i[0],i[1]).add(i[0]),c=P0);let f=i[o%s],u=i[(o+1)%s];if(this.closed||o+2<s?h=i[(o+2)%s]:(C0.subVectors(i[s-1],i[s-2]).add(i[s-1]),h=C0),this.curveType==="centripetal"||this.curveType==="chordal"){let d=this.curveType==="chordal"?.5:.25,p=Math.pow(c.distanceToSquared(f),d),v=Math.pow(f.distanceToSquared(u),d),g=Math.pow(u.distanceToSquared(h),d);v<1e-4&&(v=1),p<1e-4&&(p=v),g<1e-4&&(g=v),Td.initNonuniformCatmullRom(c.x,f.x,u.x,h.x,p,v,g),Ad.initNonuniformCatmullRom(c.y,f.y,u.y,h.y,p,v,g),Rd.initNonuniformCatmullRom(c.z,f.z,u.z,h.z,p,v,g)}else this.curveType==="catmullrom"&&(Td.initCatmullRom(c.x,f.x,u.x,h.x,this.tension),Ad.initCatmullRom(c.y,f.y,u.y,h.y,this.tension),Rd.initCatmullRom(c.z,f.z,u.z,h.z,this.tension));return n.set(Td.calc(l),Ad.calc(l),Rd.calc(l)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let i=t.points[e];this.points.push(i.clone())}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let i=this.points[e];t.points.push(i.toArray())}return t.closed=this.closed,t.curveType=this.curveType,t.tension=this.tension,t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let i=t.points[e];this.points.push(new I().fromArray(i))}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}};function I0(r,t,e,n,i){let s=(n-t)*.5,a=(i-e)*.5,o=r*r,l=r*o;return(2*e-2*n+s+a)*l+(-3*e+3*n-2*s-a)*o+s*r+e}function $v(r,t){let e=1-r;return e*e*t}function Jv(r,t){return 2*(1-r)*r*t}function Kv(r,t){return r*r*t}function Go(r,t,e,n){return $v(r,t)+Jv(r,e)+Kv(r,n)}function jv(r,t){let e=1-r;return e*e*e*t}function Qv(r,t){let e=1-r;return 3*e*e*r*t}function ty(r,t){return 3*(1-r)*r*r*t}function ey(r,t){return r*r*r*t}function Vo(r,t,e,n,i){return jv(r,t)+Qv(r,e)+ty(r,n)+ey(r,i)}var La=class extends Zn{constructor(t=new it,e=new it,n=new it,i=new it){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=t,this.v1=e,this.v2=n,this.v3=i}getPoint(t,e=new it){let n=e,i=this.v0,s=this.v1,a=this.v2,o=this.v3;return n.set(Vo(t,i.x,s.x,a.x,o.x),Vo(t,i.y,s.y,a.y,o.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},ml=class extends Zn{constructor(t=new I,e=new I,n=new I,i=new I){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=t,this.v1=e,this.v2=n,this.v3=i}getPoint(t,e=new I){let n=e,i=this.v0,s=this.v1,a=this.v2,o=this.v3;return n.set(Vo(t,i.x,s.x,a.x,o.x),Vo(t,i.y,s.y,a.y,o.y),Vo(t,i.z,s.z,a.z,o.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},Da=class extends Zn{constructor(t=new it,e=new it){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=t,this.v2=e}getPoint(t,e=new it){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new it){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},gl=class extends Zn{constructor(t=new I,e=new I){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=t,this.v2=e}getPoint(t,e=new I){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new I){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Na=class extends Zn{constructor(t=new it,e=new it,n=new it){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new it){let n=e,i=this.v0,s=this.v1,a=this.v2;return n.set(Go(t,i.x,s.x,a.x),Go(t,i.y,s.y,a.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Fa=class extends Zn{constructor(t=new I,e=new I,n=new I){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new I){let n=e,i=this.v0,s=this.v1,a=this.v2;return n.set(Go(t,i.x,s.x,a.x),Go(t,i.y,s.y,a.y),Go(t,i.z,s.z,a.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Ua=class extends Zn{constructor(t=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=t}getPoint(t,e=new it){let n=e,i=this.points,s=(i.length-1)*t,a=Math.floor(s),o=s-a,l=i[a===0?a:a-1],c=i[a],h=i[a>i.length-2?i.length-1:a+1],f=i[a>i.length-3?i.length-1:a+2];return n.set(I0(o,l.x,c.x,h.x,f.x),I0(o,l.y,c.y,h.y,f.y)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let i=t.points[e];this.points.push(i.clone())}return this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let i=this.points[e];t.points.push(i.toArray())}return t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let i=t.points[e];this.points.push(new it().fromArray(i))}return this}},yu=Object.freeze({__proto__:null,ArcCurve:pl,CatmullRomCurve3:bs,CubicBezierCurve:La,CubicBezierCurve3:ml,EllipseCurve:Ss,LineCurve:Da,LineCurve3:gl,QuadraticBezierCurve:Na,QuadraticBezierCurve3:Fa,SplineCurve:Ua}),_l=class extends Zn{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(t){this.curves.push(t)}closePath(){let t=this.curves[0].getPoint(0),e=this.curves[this.curves.length-1].getPoint(1);if(!t.equals(e)){let n=t.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new yu[n](e,t))}return this}getPoint(t,e){let n=t*this.getLength(),i=this.getCurveLengths(),s=0;for(;s<i.length;){if(i[s]>=n){let a=i[s]-n,o=this.curves[s],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,e)}s++}return null}getLength(){let t=this.getCurveLengths();return t[t.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let t=[],e=0;for(let n=0,i=this.curves.length;n<i;n++)e+=this.curves[n].getLength(),t.push(e);return this.cacheLengths=t,t}getSpacedPoints(t=40){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return this.autoClose&&e.push(e[0]),e}getPoints(t=12){let e=[],n;for(let i=0,s=this.curves;i<s.length;i++){let a=s[i],o=a.isEllipseCurve?t*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?t*a.points.length:t,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];n&&n.equals(h)||(e.push(h),n=h)}}return this.autoClose&&e.length>1&&!e[e.length-1].equals(e[0])&&e.push(e[0]),e}copy(t){super.copy(t),this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let i=t.curves[e];this.curves.push(i.clone())}return this.autoClose=t.autoClose,this}toJSON(){let t=super.toJSON();t.autoClose=this.autoClose,t.curves=[];for(let e=0,n=this.curves.length;e<n;e++){let i=this.curves[e];t.curves.push(i.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.autoClose=t.autoClose,this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let i=t.curves[e];this.curves.push(new yu[i.type]().fromJSON(i))}return this}},Br=class extends _l{constructor(t){super(),this.type="Path",this.currentPoint=new it,t&&this.setFromPoints(t)}setFromPoints(t){this.moveTo(t[0].x,t[0].y);for(let e=1,n=t.length;e<n;e++)this.lineTo(t[e].x,t[e].y);return this}moveTo(t,e){return this.currentPoint.set(t,e),this}lineTo(t,e){let n=new Da(this.currentPoint.clone(),new it(t,e));return this.curves.push(n),this.currentPoint.set(t,e),this}quadraticCurveTo(t,e,n,i){let s=new Na(this.currentPoint.clone(),new it(t,e),new it(n,i));return this.curves.push(s),this.currentPoint.set(n,i),this}bezierCurveTo(t,e,n,i,s,a){let o=new La(this.currentPoint.clone(),new it(t,e),new it(n,i),new it(s,a));return this.curves.push(o),this.currentPoint.set(s,a),this}splineThru(t){let e=[this.currentPoint.clone()].concat(t),n=new Ua(e);return this.curves.push(n),this.currentPoint.copy(t[t.length-1]),this}arc(t,e,n,i,s,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(t+o,e+l,n,i,s,a),this}absarc(t,e,n,i,s,a){return this.absellipse(t,e,n,n,i,s,a),this}ellipse(t,e,n,i,s,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(t+c,e+h,n,i,s,a,o,l),this}absellipse(t,e,n,i,s,a,o,l){let c=new Ss(t,e,n,i,s,a,o,l);if(this.curves.length>0){let f=c.getPoint(0);f.equals(this.currentPoint)||this.lineTo(f.x,f.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(t){return super.copy(t),this.currentPoint.copy(t.currentPoint),this}toJSON(){let t=super.toJSON();return t.currentPoint=this.currentPoint.toArray(),t}fromJSON(t){return super.fromJSON(t),this.currentPoint.fromArray(t.currentPoint),this}},zr=class extends Br{constructor(t){super(t),this.uuid=Qn(),this.type="Shape",this.holes=[]}getPointsHoles(t){let e=[];for(let n=0,i=this.holes.length;n<i;n++)e[n]=this.holes[n].getPoints(t);return e}extractPoints(t){return{shape:this.getPoints(t),holes:this.getPointsHoles(t)}}copy(t){super.copy(t),this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let i=t.holes[e];this.holes.push(i.clone())}return this}toJSON(){let t=super.toJSON();t.uuid=this.uuid,t.holes=[];for(let e=0,n=this.holes.length;e<n;e++){let i=this.holes[e];t.holes.push(i.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.uuid=t.uuid,this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let i=t.holes[e];this.holes.push(new Br().fromJSON(i))}return this}};function ny(r,t,e=2){let n=t&&t.length,i=n?t[0]*e:r.length,s=o_(r,0,i,e,!0),a=[];if(!s||s.next===s.prev)return a;let o,l,c;if(n&&(s=oy(r,t,s,e)),r.length>80*e){o=r[0],l=r[1];let h=o,f=l;for(let u=e;u<i;u+=e){let d=r[u],p=r[u+1];d<o&&(o=d),p<l&&(l=p),d>h&&(h=d),p>f&&(f=p)}c=Math.max(h-o,f-l),c=c!==0?32767/c:0}return xl(s,a,e,o,l,c,0),a}function o_(r,t,e,n,i){let s;if(i===xy(r,t,e,n)>0)for(let a=t;a<e;a+=n)s=L0(a/n|0,r[a],r[a+1],s);else for(let a=e-n;a>=t;a-=n)s=L0(a/n|0,r[a],r[a+1],s);return s&&Oa(s,s.next)&&(yl(s),s=s.next),s}function Es(r,t){if(!r)return r;t||(t=r);let e=r,n;do if(n=!1,!e.steiner&&(Oa(e,e.next)||Be(e.prev,e,e.next)===0)){if(yl(e),e=t=e.prev,e===e.next)break;n=!0}else e=e.next;while(n||e!==t);return t}function xl(r,t,e,n,i,s,a){if(!r)return;!a&&s&&fy(r,n,i,s);let o=r;for(;r.prev!==r.next;){let l=r.prev,c=r.next;if(s?ry(r,n,i,s):iy(r)){t.push(l.i,r.i,c.i),yl(r),r=c.next,o=c.next;continue}if(r=c,r===o){a?a===1?(r=sy(Es(r),t),xl(r,t,e,n,i,s,2)):a===2&&ay(r,t,e,n,i,s):xl(Es(r),t,e,n,i,s,1);break}}}function iy(r){let t=r.prev,e=r,n=r.next;if(Be(t,e,n)>=0)return!1;let i=t.x,s=e.x,a=n.x,o=t.y,l=e.y,c=n.y,h=Math.min(i,s,a),f=Math.min(o,l,c),u=Math.max(i,s,a),d=Math.max(o,l,c),p=n.next;for(;p!==t;){if(p.x>=h&&p.x<=u&&p.y>=f&&p.y<=d&&Bo(i,o,s,l,a,c,p.x,p.y)&&Be(p.prev,p,p.next)>=0)return!1;p=p.next}return!0}function ry(r,t,e,n){let i=r.prev,s=r,a=r.next;if(Be(i,s,a)>=0)return!1;let o=i.x,l=s.x,c=a.x,h=i.y,f=s.y,u=a.y,d=Math.min(o,l,c),p=Math.min(h,f,u),v=Math.max(o,l,c),g=Math.max(h,f,u),m=Bd(d,p,t,e,n),E=Bd(v,g,t,e,n),x=r.prevZ,_=r.nextZ;for(;x&&x.z>=m&&_&&_.z<=E;){if(x.x>=d&&x.x<=v&&x.y>=p&&x.y<=g&&x!==i&&x!==a&&Bo(o,h,l,f,c,u,x.x,x.y)&&Be(x.prev,x,x.next)>=0||(x=x.prevZ,_.x>=d&&_.x<=v&&_.y>=p&&_.y<=g&&_!==i&&_!==a&&Bo(o,h,l,f,c,u,_.x,_.y)&&Be(_.prev,_,_.next)>=0))return!1;_=_.nextZ}for(;x&&x.z>=m;){if(x.x>=d&&x.x<=v&&x.y>=p&&x.y<=g&&x!==i&&x!==a&&Bo(o,h,l,f,c,u,x.x,x.y)&&Be(x.prev,x,x.next)>=0)return!1;x=x.prevZ}for(;_&&_.z<=E;){if(_.x>=d&&_.x<=v&&_.y>=p&&_.y<=g&&_!==i&&_!==a&&Bo(o,h,l,f,c,u,_.x,_.y)&&Be(_.prev,_,_.next)>=0)return!1;_=_.nextZ}return!0}function sy(r,t){let e=r;do{let n=e.prev,i=e.next.next;!Oa(n,i)&&c_(n,e,e.next,i)&&vl(n,i)&&vl(i,n)&&(t.push(n.i,e.i,i.i),yl(e),yl(e.next),e=r=i),e=e.next}while(e!==r);return Es(e)}function ay(r,t,e,n,i,s){let a=r;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&my(a,o)){let l=h_(a,o);a=Es(a,a.next),l=Es(l,l.next),xl(a,t,e,n,i,s,0),xl(l,t,e,n,i,s,0);return}o=o.next}a=a.next}while(a!==r)}function oy(r,t,e,n){let i=[];for(let s=0,a=t.length;s<a;s++){let o=t[s]*n,l=s<a-1?t[s+1]*n:r.length,c=o_(r,o,l,n,!1);c===c.next&&(c.steiner=!0),i.push(py(c))}i.sort(ly);for(let s=0;s<i.length;s++)e=cy(i[s],e);return e}function ly(r,t){let e=r.x-t.x;if(e===0&&(e=r.y-t.y,e===0)){let n=(r.next.y-r.y)/(r.next.x-r.x),i=(t.next.y-t.y)/(t.next.x-t.x);e=n-i}return e}function cy(r,t){let e=hy(r,t);if(!e)return t;let n=h_(e,r);return Es(n,n.next),Es(e,e.next)}function hy(r,t){let e=t,n=r.x,i=r.y,s=-1/0,a;if(Oa(r,e))return e;do{if(Oa(r,e.next))return e.next;if(i<=e.y&&i>=e.next.y&&e.next.y!==e.y){let f=e.x+(i-e.y)*(e.next.x-e.x)/(e.next.y-e.y);if(f<=n&&f>s&&(s=f,a=e.x<e.next.x?e:e.next,f===n))return a}e=e.next}while(e!==t);if(!a)return null;let o=a,l=a.x,c=a.y,h=1/0;e=a;do{if(n>=e.x&&e.x>=l&&n!==e.x&&l_(i<c?n:s,i,l,c,i<c?s:n,i,e.x,e.y)){let f=Math.abs(i-e.y)/(n-e.x);vl(e,r)&&(f<h||f===h&&(e.x>a.x||e.x===a.x&&uy(a,e)))&&(a=e,h=f)}e=e.next}while(e!==o);return a}function uy(r,t){return Be(r.prev,r,t.prev)<0&&Be(t.next,r,r.next)<0}function fy(r,t,e,n){let i=r;do i.z===0&&(i.z=Bd(i.x,i.y,t,e,n)),i.prevZ=i.prev,i.nextZ=i.next,i=i.next;while(i!==r);i.prevZ.nextZ=null,i.prevZ=null,dy(i)}function dy(r){let t,e=1;do{let n=r,i;r=null;let s=null;for(t=0;n;){t++;let a=n,o=0;for(let c=0;c<e&&(o++,a=a.nextZ,!!a);c++);let l=e;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||n.z<=a.z)?(i=n,n=n.nextZ,o--):(i=a,a=a.nextZ,l--),s?s.nextZ=i:r=i,i.prevZ=s,s=i;n=a}s.nextZ=null,e*=2}while(t>1);return r}function Bd(r,t,e,n,i){return r=(r-e)*i|0,t=(t-n)*i|0,r=(r|r<<8)&16711935,r=(r|r<<4)&252645135,r=(r|r<<2)&858993459,r=(r|r<<1)&1431655765,t=(t|t<<8)&16711935,t=(t|t<<4)&252645135,t=(t|t<<2)&858993459,t=(t|t<<1)&1431655765,r|t<<1}function py(r){let t=r,e=r;do(t.x<e.x||t.x===e.x&&t.y<e.y)&&(e=t),t=t.next;while(t!==r);return e}function l_(r,t,e,n,i,s,a,o){return(i-a)*(t-o)>=(r-a)*(s-o)&&(r-a)*(n-o)>=(e-a)*(t-o)&&(e-a)*(s-o)>=(i-a)*(n-o)}function Bo(r,t,e,n,i,s,a,o){return!(r===a&&t===o)&&l_(r,t,e,n,i,s,a,o)}function my(r,t){return r.next.i!==t.i&&r.prev.i!==t.i&&!gy(r,t)&&(vl(r,t)&&vl(t,r)&&_y(r,t)&&(Be(r.prev,r,t.prev)||Be(r,t.prev,t))||Oa(r,t)&&Be(r.prev,r,r.next)>0&&Be(t.prev,t,t.next)>0)}function Be(r,t,e){return(t.y-r.y)*(e.x-t.x)-(t.x-r.x)*(e.y-t.y)}function Oa(r,t){return r.x===t.x&&r.y===t.y}function c_(r,t,e,n){let i=qh(Be(r,t,e)),s=qh(Be(r,t,n)),a=qh(Be(e,n,r)),o=qh(Be(e,n,t));return!!(i!==s&&a!==o||i===0&&Xh(r,e,t)||s===0&&Xh(r,n,t)||a===0&&Xh(e,r,n)||o===0&&Xh(e,t,n))}function Xh(r,t,e){return t.x<=Math.max(r.x,e.x)&&t.x>=Math.min(r.x,e.x)&&t.y<=Math.max(r.y,e.y)&&t.y>=Math.min(r.y,e.y)}function qh(r){return r>0?1:r<0?-1:0}function gy(r,t){let e=r;do{if(e.i!==r.i&&e.next.i!==r.i&&e.i!==t.i&&e.next.i!==t.i&&c_(e,e.next,r,t))return!0;e=e.next}while(e!==r);return!1}function vl(r,t){return Be(r.prev,r,r.next)<0?Be(r,t,r.next)>=0&&Be(r,r.prev,t)>=0:Be(r,t,r.prev)<0||Be(r,r.next,t)<0}function _y(r,t){let e=r,n=!1,i=(r.x+t.x)/2,s=(r.y+t.y)/2;do e.y>s!=e.next.y>s&&e.next.y!==e.y&&i<(e.next.x-e.x)*(s-e.y)/(e.next.y-e.y)+e.x&&(n=!n),e=e.next;while(e!==r);return n}function h_(r,t){let e=zd(r.i,r.x,r.y),n=zd(t.i,t.x,t.y),i=r.next,s=t.prev;return r.next=t,t.prev=r,e.next=i,i.prev=e,n.next=e,e.prev=n,s.next=n,n.prev=s,n}function L0(r,t,e,n){let i=zd(r,t,e);return n?(i.next=n.next,i.prev=n,n.next.prev=i,n.next=i):(i.prev=i,i.next=i),i}function yl(r){r.next.prev=r.prev,r.prev.next=r.next,r.prevZ&&(r.prevZ.nextZ=r.nextZ),r.nextZ&&(r.nextZ.prevZ=r.prevZ)}function zd(r,t,e){return{i:r,x:t,y:e,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function xy(r,t,e,n){let i=0;for(let s=t,a=e-n;s<e;s+=n)i+=(r[a]-r[s])*(r[s+1]+r[a+1]),a=s;return i}var Hd=class{static triangulate(t,e,n=2){return ny(t,e,n)}},ui=class r{static area(t){let e=t.length,n=0;for(let i=e-1,s=0;s<e;i=s++)n+=t[i].x*t[s].y-t[s].x*t[i].y;return n*.5}static isClockWise(t){return r.area(t)<0}static triangulateShape(t,e){let n=[],i=[],s=[];D0(t),N0(n,t);let a=t.length;e.forEach(D0);for(let l=0;l<e.length;l++)i.push(a),a+=e[l].length,N0(n,e[l]);let o=Hd.triangulate(n,i);for(let l=0;l<o.length;l+=3)s.push(o.slice(l,l+3));return s}};function D0(r){let t=r.length;t>2&&r[t-1].equals(r[0])&&r.pop()}function N0(r,t){for(let e=0;e<t.length;e++)r.push(t[e].x),r.push(t[e].y)}var Ml=class r extends Dt{constructor(t=new zr([new it(.5,.5),new it(-.5,.5),new it(-.5,-.5),new it(.5,-.5)]),e={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:t,options:e},t=Array.isArray(t)?t:[t];let n=this,i=[],s=[];for(let o=0,l=t.length;o<l;o++){let c=t[o];a(c)}this.setAttribute("position",new ht(i,3)),this.setAttribute("uv",new ht(s,2)),this.computeVertexNormals();function a(o){let l=[],c=e.curveSegments!==void 0?e.curveSegments:12,h=e.steps!==void 0?e.steps:1,f=e.depth!==void 0?e.depth:1,u=e.bevelEnabled!==void 0?e.bevelEnabled:!0,d=e.bevelThickness!==void 0?e.bevelThickness:.2,p=e.bevelSize!==void 0?e.bevelSize:d-.1,v=e.bevelOffset!==void 0?e.bevelOffset:0,g=e.bevelSegments!==void 0?e.bevelSegments:3,m=e.extrudePath,E=e.UVGenerator!==void 0?e.UVGenerator:vy,x,_=!1,y,S,w,b;if(m){x=m.getSpacedPoints(h),_=!0,u=!1;let lt=m.isCatmullRomCurve3?m.closed:!1;y=m.computeFrenetFrames(h,lt),S=new I,w=new I,b=new I}u||(g=0,d=0,p=0,v=0);let T=o.extractPoints(c),P=T.shape,D=T.holes;if(!ui.isClockWise(P)){P=P.reverse();for(let lt=0,pt=D.length;lt<pt;lt++){let _t=D[lt];ui.isClockWise(_t)&&(D[lt]=_t.reverse())}}function O(lt){let _t=10000000000000001e-36,gt=lt[0];for(let bt=1;bt<=lt.length;bt++){let qt=bt%lt.length,Wt=lt[qt],G=Wt.x-gt.x,X=Wt.y-gt.y,C=G*G+X*X,V=Math.max(Math.abs(Wt.x),Math.abs(Wt.y),Math.abs(gt.x),Math.abs(gt.y)),et=_t*V*V;if(C<=et){lt.splice(qt,1),bt--;continue}gt=Wt}}O(P),D.forEach(O);let N=D.length,k=P;for(let lt=0;lt<N;lt++){let pt=D[lt];P=P.concat(pt)}function J(lt,pt,_t){return pt||kt("ExtrudeGeometry: vec does not exist"),lt.clone().addScaledVector(pt,_t)}let Z=P.length;function ut(lt,pt,_t){let gt,bt,qt,Wt=lt.x-pt.x,G=lt.y-pt.y,X=_t.x-lt.x,C=_t.y-lt.y,V=Wt*Wt+G*G,et=Wt*C-G*X;if(Math.abs(et)>Number.EPSILON){let A=Math.sqrt(V),M=Math.sqrt(X*X+C*C),L=pt.x-G/A,F=pt.y+Wt/A,z=_t.x-C/M,Q=_t.y+X/M,rt=((z-L)*C-(Q-F)*X)/(Wt*C-G*X);gt=L+Wt*rt-lt.x,bt=F+G*rt-lt.y;let W=gt*gt+bt*bt;if(W<=2)return new it(gt,bt);qt=Math.sqrt(W/2)}else{let A=!1;Wt>Number.EPSILON?X>Number.EPSILON&&(A=!0):Wt<-Number.EPSILON?X<-Number.EPSILON&&(A=!0):Math.sign(G)===Math.sign(C)&&(A=!0),A?(gt=-G,bt=Wt,qt=Math.sqrt(V)):(gt=Wt,bt=G,qt=Math.sqrt(V/2))}return new it(gt/qt,bt/qt)}let j=[];for(let lt=0,pt=k.length,_t=pt-1,gt=lt+1;lt<pt;lt++,_t++,gt++)_t===pt&&(_t=0),gt===pt&&(gt=0),j[lt]=ut(k[lt],k[_t],k[gt]);let at=[],ot,Ht=j.concat();for(let lt=0,pt=N;lt<pt;lt++){let _t=D[lt];ot=[];for(let gt=0,bt=_t.length,qt=bt-1,Wt=gt+1;gt<bt;gt++,qt++,Wt++)qt===bt&&(qt=0),Wt===bt&&(Wt=0),ot[gt]=ut(_t[gt],_t[qt],_t[Wt]);at.push(ot),Ht=Ht.concat(ot)}let Ft;if(g===0)Ft=ui.triangulateShape(k,D);else{let lt=[],pt=[];for(let _t=0;_t<g;_t++){let gt=_t/g,bt=d*Math.cos(gt*Math.PI/2),qt=p*Math.sin(gt*Math.PI/2)+v;for(let Wt=0,G=k.length;Wt<G;Wt++){let X=J(k[Wt],j[Wt],qt);Mt(X.x,X.y,-bt),gt===0&&lt.push(X)}for(let Wt=0,G=N;Wt<G;Wt++){let X=D[Wt];ot=at[Wt];let C=[];for(let V=0,et=X.length;V<et;V++){let A=J(X[V],ot[V],qt);Mt(A.x,A.y,-bt),gt===0&&C.push(A)}gt===0&&pt.push(C)}}Ft=ui.triangulateShape(lt,pt)}let fe=Ft.length,te=p+v;for(let lt=0;lt<Z;lt++){let pt=u?J(P[lt],Ht[lt],te):P[lt];_?(w.copy(y.normals[0]).multiplyScalar(pt.x),S.copy(y.binormals[0]).multiplyScalar(pt.y),b.copy(x[0]).add(w).add(S),Mt(b.x,b.y,b.z)):Mt(pt.x,pt.y,0)}for(let lt=1;lt<=h;lt++)for(let pt=0;pt<Z;pt++){let _t=u?J(P[pt],Ht[pt],te):P[pt];_?(w.copy(y.normals[lt]).multiplyScalar(_t.x),S.copy(y.binormals[lt]).multiplyScalar(_t.y),b.copy(x[lt]).add(w).add(S),Mt(b.x,b.y,b.z)):Mt(_t.x,_t.y,f/h*lt)}for(let lt=g-1;lt>=0;lt--){let pt=lt/g,_t=d*Math.cos(pt*Math.PI/2),gt=p*Math.sin(pt*Math.PI/2)+v;for(let bt=0,qt=k.length;bt<qt;bt++){let Wt=J(k[bt],j[bt],gt);Mt(Wt.x,Wt.y,f+_t)}for(let bt=0,qt=D.length;bt<qt;bt++){let Wt=D[bt];ot=at[bt];for(let G=0,X=Wt.length;G<X;G++){let C=J(Wt[G],ot[G],gt);_?Mt(C.x,C.y+x[h-1].y,x[h-1].x+_t):Mt(C.x,C.y,f+_t)}}}jt(),tt();function jt(){let lt=i.length/3;if(u){let pt=0,_t=Z*pt;for(let gt=0;gt<fe;gt++){let bt=Ft[gt];Zt(bt[2]+_t,bt[1]+_t,bt[0]+_t)}pt=h+g*2,_t=Z*pt;for(let gt=0;gt<fe;gt++){let bt=Ft[gt];Zt(bt[0]+_t,bt[1]+_t,bt[2]+_t)}}else{for(let pt=0;pt<fe;pt++){let _t=Ft[pt];Zt(_t[2],_t[1],_t[0])}for(let pt=0;pt<fe;pt++){let _t=Ft[pt];Zt(_t[0]+Z*h,_t[1]+Z*h,_t[2]+Z*h)}}n.addGroup(lt,i.length/3-lt,0)}function tt(){let lt=i.length/3,pt=0;st(k,pt),pt+=k.length;for(let _t=0,gt=D.length;_t<gt;_t++){let bt=D[_t];st(bt,pt),pt+=bt.length}n.addGroup(lt,i.length/3-lt,1)}function st(lt,pt){let _t=lt.length;for(;--_t>=0;){let gt=_t,bt=_t-1;bt<0&&(bt=lt.length-1);for(let qt=0,Wt=h+g*2;qt<Wt;qt++){let G=Z*qt,X=Z*(qt+1),C=pt+gt+G,V=pt+bt+G,et=pt+bt+X,A=pt+gt+X;Ct(C,V,et,A)}}}function Mt(lt,pt,_t){l.push(lt),l.push(pt),l.push(_t)}function Zt(lt,pt,_t){$t(lt),$t(pt),$t(_t);let gt=i.length/3,bt=E.generateTopUV(n,i,gt-3,gt-2,gt-1);ge(bt[0]),ge(bt[1]),ge(bt[2])}function Ct(lt,pt,_t,gt){$t(lt),$t(pt),$t(gt),$t(pt),$t(_t),$t(gt);let bt=i.length/3,qt=E.generateSideWallUV(n,i,bt-6,bt-3,bt-2,bt-1);ge(qt[0]),ge(qt[1]),ge(qt[3]),ge(qt[1]),ge(qt[2]),ge(qt[3])}function $t(lt){i.push(l[lt*3+0]),i.push(l[lt*3+1]),i.push(l[lt*3+2])}function ge(lt){s.push(lt.x),s.push(lt.y)}}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON(),e=this.parameters.shapes,n=this.parameters.options;return yy(e,n,t)}static fromJSON(t,e){let n=[];for(let s=0,a=t.shapes.length;s<a;s++){let o=e[t.shapes[s]];n.push(o)}let i=t.options.extrudePath;return i!==void 0&&(t.options.extrudePath=new yu[i.type]().fromJSON(i)),new r(n,t.options)}},vy={generateTopUV:function(r,t,e,n,i){let s=t[e*3],a=t[e*3+1],o=t[n*3],l=t[n*3+1],c=t[i*3],h=t[i*3+1];return[new it(s,a),new it(o,l),new it(c,h)]},generateSideWallUV:function(r,t,e,n,i,s){let a=t[e*3],o=t[e*3+1],l=t[e*3+2],c=t[n*3],h=t[n*3+1],f=t[n*3+2],u=t[i*3],d=t[i*3+1],p=t[i*3+2],v=t[s*3],g=t[s*3+1],m=t[s*3+2];return Math.abs(o-h)<Math.abs(a-c)?[new it(a,1-l),new it(c,1-f),new it(u,1-p),new it(v,1-m)]:[new it(o,1-l),new it(h,1-f),new it(d,1-p),new it(g,1-m)]}};function yy(r,t,e){if(e.shapes=[],Array.isArray(r))for(let n=0,i=r.length;n<i;n++){let s=r[n];e.shapes.push(s.uuid)}else e.shapes.push(r.uuid);return e.options=Object.assign({},t),t.extrudePath!==void 0&&(e.options.extrudePath=t.extrudePath.toJSON()),e}var fr=class r extends ur{constructor(t=1,e=0){let n=(1+Math.sqrt(5))/2,i=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],s=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(i,s,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new r(t.radius,t.detail)}},Sl=class r extends Dt{constructor(t=[new it(0,-.5),new it(.5,0),new it(0,.5)],e=12,n=0,i=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:t,segments:e,phiStart:n,phiLength:i},e=Math.floor(e),i=Jt(i,0,Math.PI*2);let s=[],a=[],o=[],l=[],c=[],h=1/e,f=new I,u=new it,d=new I,p=new I,v=new I,g=0,m=0;for(let E=0;E<=t.length-1;E++)switch(E){case 0:g=t[E+1].x-t[E].x,m=t[E+1].y-t[E].y,d.x=m*1,d.y=-g,d.z=m*0,v.copy(d),d.normalize(),l.push(d.x,d.y,d.z);break;case t.length-1:l.push(v.x,v.y,v.z);break;default:g=t[E+1].x-t[E].x,m=t[E+1].y-t[E].y,d.x=m*1,d.y=-g,d.z=m*0,p.copy(d),d.x+=v.x,d.y+=v.y,d.z+=v.z,d.normalize(),l.push(d.x,d.y,d.z),v.copy(p)}for(let E=0;E<=e;E++){let x=n+E*h*i,_=Math.sin(x),y=Math.cos(x);for(let S=0;S<=t.length-1;S++){f.x=t[S].x*_,f.y=t[S].y,f.z=t[S].x*y,a.push(f.x,f.y,f.z),u.x=E/e,u.y=S/(t.length-1),o.push(u.x,u.y);let w=l[3*S+0]*_,b=l[3*S+1],T=l[3*S+0]*y;c.push(w,b,T)}}for(let E=0;E<e;E++)for(let x=0;x<t.length-1;x++){let _=x+E*t.length,y=_,S=_+t.length,w=_+t.length+1,b=_+1;s.push(y,S,b),s.push(w,b,S)}this.setIndex(s),this.setAttribute("position",new ht(a,3)),this.setAttribute("uv",new ht(o,2)),this.setAttribute("normal",new ht(c,3))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.points,t.segments,t.phiStart,t.phiLength)}},Ba=class r extends ur{constructor(t=1,e=0){let n=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],i=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(n,i,t,e),this.type="OctahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new r(t.radius,t.detail)}},ei=class r extends Dt{constructor(t=1,e=1,n=1,i=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:i};let s=t/2,a=e/2,o=Math.floor(n),l=Math.floor(i),c=o+1,h=l+1,f=t/o,u=e/l,d=[],p=[],v=[],g=[];for(let m=0;m<h;m++){let E=m*u-a;for(let x=0;x<c;x++){let _=x*f-s;p.push(_,-E,0),v.push(0,0,1),g.push(x/o),g.push(1-m/l)}}for(let m=0;m<l;m++)for(let E=0;E<o;E++){let x=E+c*m,_=E+c*(m+1),y=E+1+c*(m+1),S=E+1+c*m;d.push(x,_,S),d.push(_,y,S)}this.setIndex(d),this.setAttribute("position",new ht(p,3)),this.setAttribute("normal",new ht(v,3)),this.setAttribute("uv",new ht(g,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.width,t.height,t.widthSegments,t.heightSegments)}},bl=class r extends Dt{constructor(t=.5,e=1,n=32,i=1,s=0,a=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:t,outerRadius:e,thetaSegments:n,phiSegments:i,thetaStart:s,thetaLength:a},n=Math.max(3,n),i=Math.max(1,i);let o=[],l=[],c=[],h=[],f=t,u=(e-t)/i,d=new I,p=new it;for(let v=0;v<=i;v++){for(let g=0;g<=n;g++){let m=s+g/n*a;d.x=f*Math.cos(m),d.y=f*Math.sin(m),l.push(d.x,d.y,d.z),c.push(0,0,1),p.x=(d.x/e+1)/2,p.y=(d.y/e+1)/2,h.push(p.x,p.y)}f+=u}for(let v=0;v<i;v++){let g=v*(n+1);for(let m=0;m<n;m++){let E=m+g,x=E,_=E+n+1,y=E+n+2,S=E+1;o.push(x,_,S),o.push(_,y,S)}}this.setIndex(o),this.setAttribute("position",new ht(l,3)),this.setAttribute("normal",new ht(c,3)),this.setAttribute("uv",new ht(h,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.innerRadius,t.outerRadius,t.thetaSegments,t.phiSegments,t.thetaStart,t.thetaLength)}},El=class r extends Dt{constructor(t=new zr([new it(0,.5),new it(-.5,-.5),new it(.5,-.5)]),e=12){super(),this.type="ShapeGeometry",this.parameters={shapes:t,curveSegments:e};let n=[],i=[],s=[],a=[],o=0,l=0;if(Array.isArray(t)===!1)c(t);else for(let h=0;h<t.length;h++)c(t[h]),this.addGroup(o,l,h),o+=l,l=0;this.setIndex(n),this.setAttribute("position",new ht(i,3)),this.setAttribute("normal",new ht(s,3)),this.setAttribute("uv",new ht(a,2));function c(h){let f=i.length/3,u=h.extractPoints(e),d=u.shape,p=u.holes;ui.isClockWise(d)===!1&&(d=d.reverse());for(let g=0,m=p.length;g<m;g++){let E=p[g];ui.isClockWise(E)===!0&&(p[g]=E.reverse())}let v=ui.triangulateShape(d,p);for(let g=0,m=p.length;g<m;g++){let E=p[g];d=d.concat(E)}for(let g=0,m=d.length;g<m;g++){let E=d[g];i.push(E.x,E.y,0),s.push(0,0,1),a.push(E.x,E.y)}for(let g=0,m=v.length;g<m;g++){let E=v[g],x=E[0]+f,_=E[1]+f,y=E[2]+f;n.push(x,_,y),l+=3}}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON(),e=this.parameters.shapes;return My(e,t)}static fromJSON(t,e){let n=[];for(let i=0,s=t.shapes.length;i<s;i++){let a=e[t.shapes[i]];n.push(a)}return new r(n,t.curveSegments)}};function My(r,t){if(t.shapes=[],Array.isArray(r))for(let e=0,n=r.length;e<n;e++){let i=r[e];t.shapes.push(i.uuid)}else t.shapes.push(r.uuid);return t}var Wi=class r extends Dt{constructor(t=1,e=32,n=16,i=0,s=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:n,phiStart:i,phiLength:s,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),n=Math.max(2,Math.floor(n));let l=Math.min(a+o,Math.PI),c=0,h=[],f=new I,u=new I,d=[],p=[],v=[],g=[];for(let m=0;m<=n;m++){let E=[],x=m/n,_=a+x*o,y=t*Math.cos(_),S=Math.sqrt(t*t-y*y),w=0;m===0&&a===0?w=.5/e:m===n&&l===Math.PI&&(w=-.5/e);for(let b=0;b<=e;b++){let T=b/e,P=i+T*s;f.x=-S*Math.cos(P),f.y=y,f.z=S*Math.sin(P),p.push(f.x,f.y,f.z),u.copy(f).normalize(),v.push(u.x,u.y,u.z),g.push(T+w,1-x),E.push(c++)}h.push(E)}for(let m=0;m<n;m++)for(let E=0;E<e;E++){let x=h[m][E+1],_=h[m][E],y=h[m+1][E],S=h[m+1][E+1];(m!==0||a>0)&&d.push(x,_,S),(m!==n-1||l<Math.PI)&&d.push(_,y,S)}this.setIndex(d),this.setAttribute("position",new ht(p,3)),this.setAttribute("normal",new ht(v,3)),this.setAttribute("uv",new ht(g,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}},wl=class r extends ur{constructor(t=1,e=0){let n=[1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],i=[2,1,0,0,3,2,1,3,0,2,3,1];super(n,i,t,e),this.type="TetrahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new r(t.radius,t.detail)}},Tl=class r extends Dt{constructor(t=1,e=.4,n=12,i=48,s=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:n,tubularSegments:i,arc:s,thetaStart:a,thetaLength:o},n=Math.floor(n),i=Math.floor(i);let l=[],c=[],h=[],f=[],u=new I,d=new I,p=new I;for(let v=0;v<=n;v++){let g=a+v/n*o;for(let m=0;m<=i;m++){let E=m/i*s;d.x=(t+e*Math.cos(g))*Math.cos(E),d.y=(t+e*Math.cos(g))*Math.sin(E),d.z=e*Math.sin(g),c.push(d.x,d.y,d.z),u.x=t*Math.cos(E),u.y=t*Math.sin(E),p.subVectors(d,u).normalize(),h.push(p.x,p.y,p.z),f.push(m/i),f.push(v/n)}}for(let v=1;v<=n;v++)for(let g=1;g<=i;g++){let m=(i+1)*v+g-1,E=(i+1)*(v-1)+g-1,x=(i+1)*(v-1)+g,_=(i+1)*v+g;l.push(m,E,_),l.push(E,x,_)}this.setIndex(l),this.setAttribute("position",new ht(c,3)),this.setAttribute("normal",new ht(h,3)),this.setAttribute("uv",new ht(f,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}},Al=class r extends Dt{constructor(t=1,e=.4,n=64,i=8,s=2,a=3){super(),this.type="TorusKnotGeometry",this.parameters={radius:t,tube:e,tubularSegments:n,radialSegments:i,p:s,q:a},n=Math.floor(n),i=Math.floor(i);let o=[],l=[],c=[],h=[],f=new I,u=new I,d=new I,p=new I,v=new I,g=new I,m=new I;for(let x=0;x<=n;++x){let _=x/n*s*Math.PI*2;E(_,s,a,t,d),E(_+.01,s,a,t,p),g.subVectors(p,d),m.addVectors(p,d),v.crossVectors(g,m),m.crossVectors(v,g),v.normalize(),m.normalize();for(let y=0;y<=i;++y){let S=y/i*Math.PI*2,w=-e*Math.cos(S),b=e*Math.sin(S);f.x=d.x+(w*m.x+b*v.x),f.y=d.y+(w*m.y+b*v.y),f.z=d.z+(w*m.z+b*v.z),l.push(f.x,f.y,f.z),u.subVectors(f,d).normalize(),c.push(u.x,u.y,u.z),h.push(x/n),h.push(y/i)}}for(let x=1;x<=n;x++)for(let _=1;_<=i;_++){let y=(i+1)*(x-1)+(_-1),S=(i+1)*x+(_-1),w=(i+1)*x+_,b=(i+1)*(x-1)+_;o.push(y,S,b),o.push(S,w,b)}this.setIndex(o),this.setAttribute("position",new ht(l,3)),this.setAttribute("normal",new ht(c,3)),this.setAttribute("uv",new ht(h,2));function E(x,_,y,S,w){let b=Math.cos(x),T=Math.sin(x),P=y/_*x,D=Math.cos(P);w.x=S*(2+D)*.5*b,w.y=S*(2+D)*T*.5,w.z=S*Math.sin(P)*.5}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.tube,t.tubularSegments,t.radialSegments,t.p,t.q)}},Rl=class r extends Dt{constructor(t=new Fa(new I(-1,-1,0),new I(-1,1,0),new I(1,1,0)),e=64,n=1,i=8,s=!1){super(),this.type="TubeGeometry",this.parameters={path:t,tubularSegments:e,radius:n,radialSegments:i,closed:s};let a=t.computeFrenetFrames(e,s);this.tangents=a.tangents,this.normals=a.normals,this.binormals=a.binormals;let o=new I,l=new I,c=new it,h=new I,f=[],u=[],d=[],p=[];v(),this.setIndex(p),this.setAttribute("position",new ht(f,3)),this.setAttribute("normal",new ht(u,3)),this.setAttribute("uv",new ht(d,2));function v(){for(let x=0;x<e;x++)g(x);g(s===!1?e:0),E(),m()}function g(x){h=t.getPointAt(x/e,h);let _=a.normals[x],y=a.binormals[x];for(let S=0;S<=i;S++){let w=S/i*Math.PI*2,b=Math.sin(w),T=-Math.cos(w);l.x=T*_.x+b*y.x,l.y=T*_.y+b*y.y,l.z=T*_.z+b*y.z,l.normalize(),u.push(l.x,l.y,l.z),o.x=h.x+n*l.x,o.y=h.y+n*l.y,o.z=h.z+n*l.z,f.push(o.x,o.y,o.z)}}function m(){for(let x=1;x<=e;x++)for(let _=1;_<=i;_++){let y=(i+1)*(x-1)+(_-1),S=(i+1)*x+(_-1),w=(i+1)*x+_,b=(i+1)*(x-1)+_;p.push(y,S,b),p.push(S,w,b)}}function E(){for(let x=0;x<=e;x++)for(let _=0;_<=i;_++)c.x=x/e,c.y=_/i,d.push(c.x,c.y)}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON();return t.path=this.parameters.path.toJSON(),t}static fromJSON(t){return new r(new yu[t.path.type]().fromJSON(t.path),t.tubularSegments,t.radius,t.radialSegments,t.closed)}},Cl=class extends Dt{constructor(t=null){if(super(),this.type="WireframeGeometry",this.parameters={geometry:t},t!==null){let e=[],n=new Set,i=new I,s=new I;if(t.index!==null){let a=t.attributes.position,o=t.index,l=t.groups;l.length===0&&(l=[{start:0,count:o.count,materialIndex:0}]);for(let c=0,h=l.length;c<h;++c){let f=l[c],u=f.start,d=f.count;for(let p=u,v=u+d;p<v;p+=3)for(let g=0;g<3;g++){let m=o.getX(p+g),E=o.getX(p+(g+1)%3);i.fromBufferAttribute(a,m),s.fromBufferAttribute(a,E),F0(i,s,n)===!0&&(e.push(i.x,i.y,i.z),e.push(s.x,s.y,s.z))}}}else{let a=t.attributes.position;for(let o=0,l=a.count/3;o<l;o++)for(let c=0;c<3;c++){let h=3*o+c,f=3*o+(c+1)%3;i.fromBufferAttribute(a,h),s.fromBufferAttribute(a,f),F0(i,s,n)===!0&&(e.push(i.x,i.y,i.z),e.push(s.x,s.y,s.z))}}this.setAttribute("position",new ht(e,3))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}};function F0(r,t,e){let n=`${r.x},${r.y},${r.z}-${t.x},${t.y},${t.z}`,i=`${t.x},${t.y},${t.z}-${r.x},${r.y},${r.z}`;return e.has(n)===!0||e.has(i)===!0?!1:(e.add(n),e.add(i),!0)}var U0=Object.freeze({__proto__:null,BoxGeometry:Xe,CapsuleGeometry:hl,CircleGeometry:ul,ConeGeometry:di,CylinderGeometry:pn,DodecahedronGeometry:fl,EdgesGeometry:dl,ExtrudeGeometry:Ml,IcosahedronGeometry:fr,LatheGeometry:Sl,OctahedronGeometry:Ba,PlaneGeometry:ei,PolyhedronGeometry:ur,RingGeometry:bl,ShapeGeometry:El,SphereGeometry:Wi,TetrahedronGeometry:wl,TorusGeometry:Tl,TorusKnotGeometry:Al,TubeGeometry:Rl,WireframeGeometry:Cl}),Pl=class extends rn{constructor(t){super(),this.isShadowMaterial=!0,this.type="ShadowMaterial",this.color=new ct(0),this.transparent=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.fog=t.fog,this}};function Bs(r){let t={};for(let e in r){t[e]={};for(let n in r[e]){let i=r[e][n];if(O0(i))i.isRenderTargetTexture?(Tt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][n]=null):t[e][n]=i.clone();else if(Array.isArray(i))if(O0(i[0])){let s=[];for(let a=0,o=i.length;a<o;a++)s[a]=i[a].clone();t[e][n]=s}else t[e][n]=i.slice();else t[e][n]=i}}return t}function An(r){let t={};for(let e=0;e<r.length;e++){let n=Bs(r[e]);for(let i in n)t[i]=n[i]}return t}function O0(r){return r&&(r.isColor||r.isMatrix3||r.isMatrix4||r.isVector2||r.isVector3||r.isVector4||r.isTexture||r.isQuaternion)}function Sy(r){let t=[];for(let e=0;e<r.length;e++)t.push(r[e].clone());return t}function Np(r){let t=r.getRenderTarget();return t===null?r.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:se.workingColorSpace}var Zi={clone:Bs,merge:An},by=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Ey=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Te=class extends rn{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=by,this.fragmentShader=Ey,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=Bs(t.uniforms),this.uniformsGroups=Sy(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let i in this.uniforms){let a=this.uniforms[i].value;a&&a.isTexture?e.uniforms[i]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[i]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[i]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[i]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[i]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[i]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[i]={type:"m4",value:a.toArray()}:e.uniforms[i]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let n={};for(let i in this.extensions)this.extensions[i]===!0&&(n[i]=!0);return Object.keys(n).length>0&&(e.extensions=n),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let n in t.uniforms){let i=t.uniforms[n];switch(this.uniforms[n]={},i.type){case"t":this.uniforms[n].value=e[i.value]||null;break;case"c":this.uniforms[n].value=new ct().setHex(i.value);break;case"v2":this.uniforms[n].value=new it().fromArray(i.value);break;case"v3":this.uniforms[n].value=new I().fromArray(i.value);break;case"v4":this.uniforms[n].value=new ce().fromArray(i.value);break;case"m3":this.uniforms[n].value=new Qt().fromArray(i.value);break;case"m4":this.uniforms[n].value=new Gt().fromArray(i.value);break;default:this.uniforms[n].value=i.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let n in t.extensions)this.extensions[n]=t.extensions[n];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Hr=class extends Te{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},Ee=class extends rn{constructor(t){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new ct(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ct(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Yi,this.normalScale=new it(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Tn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={STANDARD:""},this.color.copy(t.color),this.roughness=t.roughness,this.metalness=t.metalness,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.roughnessMap=t.roughnessMap,this.metalnessMap=t.metalnessMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.envMapIntensity=t.envMapIntensity,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},Il=class extends Ee{constructor(t){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new it(1,1),this.clearcoatNormalMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return Jt(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(e){this.ior=(1+.4*e)/(1-.4*e)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessRange=[100,400],this.iridescenceThicknessMap=null,this.sheenColor=new ct(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new ct(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new ct(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(t)}get anisotropy(){return this._anisotropy}set anisotropy(t){this._anisotropy>0!=t>0&&this.version++,this._anisotropy=t}get clearcoat(){return this._clearcoat}set clearcoat(t){this._clearcoat>0!=t>0&&this.version++,this._clearcoat=t}get iridescence(){return this._iridescence}set iridescence(t){this._iridescence>0!=t>0&&this.version++,this._iridescence=t}get dispersion(){return this._dispersion}set dispersion(t){this._dispersion>0!=t>0&&this.version++,this._dispersion=t}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(t){this._retroreflectivity>0!=t>0&&this.version++,this._retroreflectivity=t}get sheen(){return this._sheen}set sheen(t){this._sheen>0!=t>0&&this.version++,this._sheen=t}get transmission(){return this._transmission}set transmission(t){this._transmission>0!=t>0&&this.version++,this._transmission=t}copy(t){return super.copy(t),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=t.anisotropy,this.anisotropyRotation=t.anisotropyRotation,this.anisotropyMap=t.anisotropyMap,this.clearcoat=t.clearcoat,this.clearcoatMap=t.clearcoatMap,this.clearcoatRoughness=t.clearcoatRoughness,this.clearcoatRoughnessMap=t.clearcoatRoughnessMap,this.clearcoatNormalMap=t.clearcoatNormalMap,this.clearcoatNormalScale.copy(t.clearcoatNormalScale),this.dispersion=t.dispersion,this.ior=t.ior,this.iridescence=t.iridescence,this.iridescenceMap=t.iridescenceMap,this.iridescenceIOR=t.iridescenceIOR,this.iridescenceThicknessRange=[...t.iridescenceThicknessRange],this.iridescenceThicknessMap=t.iridescenceThicknessMap,this.retroreflectivity=t.retroreflectivity,this.sheen=t.sheen,this.sheenColor.copy(t.sheenColor),this.sheenColorMap=t.sheenColorMap,this.sheenRoughness=t.sheenRoughness,this.sheenRoughnessMap=t.sheenRoughnessMap,this.transmission=t.transmission,this.transmissionMap=t.transmissionMap,this.thickness=t.thickness,this.thicknessMap=t.thicknessMap,this.attenuationDistance=t.attenuationDistance,this.attenuationColor.copy(t.attenuationColor),this.specularIntensity=t.specularIntensity,this.specularIntensityMap=t.specularIntensityMap,this.specularColor.copy(t.specularColor),this.specularColorMap=t.specularColorMap,this}},Ll=class extends rn{constructor(t){super(),this.isMeshPhongMaterial=!0,this.type="MeshPhongMaterial",this.color=new ct(16777215),this.specular=new ct(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ct(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Yi,this.normalScale=new it(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Tn,this.combine=Za,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.specular.copy(t.specular),this.shininess=t.shininess,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},Dl=class extends rn{constructor(t){super(),this.isMeshToonMaterial=!0,this.defines={TOON:""},this.type="MeshToonMaterial",this.color=new ct(16777215),this.map=null,this.gradientMap=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ct(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Yi,this.normalScale=new it(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.alphaMap=null,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.gradientMap=t.gradientMap,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.alphaMap=t.alphaMap,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},Nl=class extends rn{constructor(t){super(),this.isMeshNormalMaterial=!0,this.type="MeshNormalMaterial",this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Yi,this.normalScale=new it(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.flatShading=!1,this.setValues(t)}copy(t){return super.copy(t),this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.flatShading=t.flatShading,this}},Fl=class extends rn{constructor(t){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new ct(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new ct(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Yi,this.normalScale=new it(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Tn,this.combine=Za,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},za=class extends rn{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Sp,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},Ha=class extends rn{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}},Ul=class extends rn{constructor(t){super(),this.isMeshMatcapMaterial=!0,this.defines={MATCAP:""},this.type="MeshMatcapMaterial",this.color=new ct(16777215),this.matcap=null,this.map=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Yi,this.normalScale=new it(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.alphaMap=null,this.wireframe=!1,this.wireframeLinewidth=1,this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={MATCAP:""},this.color.copy(t.color),this.matcap=t.matcap,this.map=t.map,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.alphaMap=t.alphaMap,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.flatShading=t.flatShading,this.fog=t.fog,this}},Ol=class extends dn{constructor(t){super(),this.isLineDashedMaterial=!0,this.type="LineDashedMaterial",this.scale=1,this.dashSize=3,this.gapSize=1,this.setValues(t)}copy(t){return super.copy(t),this.scale=t.scale,this.dashSize=t.dashSize,this.gapSize=t.gapSize,this}};function Si(r,t){return!r||r.constructor===t?r:typeof t.BYTES_PER_ELEMENT=="number"?new t(r):Array.prototype.slice.call(r)}function Wo(r){return r!==void 0&&r.inTangents!==void 0&&r.outTangents!==void 0}function u_(r){function t(i,s){return r[i]-r[s]}let e=r.length,n=new Array(e);for(let i=0;i!==e;++i)n[i]=i;return n.sort(t),n}function kd(r,t,e){let n=r.length,i=new r.constructor(n);for(let s=0,a=0;a!==n;++s){let o=e[s]*t;for(let l=0;l!==t;++l)i[a++]=r[o+l]}return i}function f_(r,t,e,n){let i=1,s=r[0];for(;s!==void 0&&s[n]===void 0;)s=r[i++];if(s===void 0)return;let a=s[n];if(a!==void 0)if(Array.isArray(a))do a=s[n],a!==void 0&&(t.push(s.time),e.push(...a)),s=r[i++];while(s!==void 0);else if(a.toArray!==void 0)do a=s[n],a!==void 0&&(t.push(s.time),a.toArray(e,e.length)),s=r[i++];while(s!==void 0);else do a=s[n],a!==void 0&&(t.push(s.time),e.push(a)),s=r[i++];while(s!==void 0)}function wy(r,t,e,n,i=30){let s=r.clone();s.name=t;let a=[];for(let l=0;l<s.tracks.length;++l){let c=s.tracks[l],h=c.getValueSize(),f=[],u=[];for(let d=0;d<c.times.length;++d){let p=c.times[d]*i;if(!(p<e||p>=n)){f.push(c.times[d]);for(let v=0;v<h;++v)u.push(c.values[d*h+v])}}f.length!==0&&(c.times=Si(f,c.times.constructor),c.values=Si(u,c.values.constructor),a.push(c))}s.tracks=a;let o=1/0;for(let l=0;l<s.tracks.length;++l)o>s.tracks[l].times[0]&&(o=s.tracks[l].times[0]);for(let l=0;l<s.tracks.length;++l)s.tracks[l].shift(-1*o);return s.resetDuration(),s}function Ty(r,t=0,e=r,n=30){n<=0&&(n=30);let i=e.tracks.length,s=t/n;for(let a=0;a<i;++a){let o=e.tracks[a],l=o.ValueTypeName;if(l==="bool"||l==="string")continue;let c=r.tracks.find(function(m){return m.name===o.name&&m.ValueTypeName===l});if(c===void 0)continue;let h=0,f=o.getValueSize();o.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline&&(h=f/3);let u=0,d=c.getValueSize();c.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline&&(u=d/3);let p=o.times.length-1,v;if(s<=o.times[0]){let m=h,E=f-h;v=o.values.slice(m,E)}else if(s>=o.times[p]){let m=p*f+h,E=m+f-h;v=o.values.slice(m,E)}else{let m=o.createInterpolant(),E=h,x=f-h;m.evaluate(s),v=m.resultBuffer.slice(E,x)}l==="quaternion"&&new Ve().fromArray(v).normalize().conjugate().toArray(v);let g=c.times.length;for(let m=0;m<g;++m){let E=m*d+u;if(l==="quaternion")Ve.multiplyQuaternionsFlat(c.values,E,v,0,c.values,E);else{let x=d-u*2;for(let _=0;_<x;++_)c.values[E+_]-=v[_]}}}return r.blendMode=bf,r}var Mu=class{static convertArray(t,e){return Si(t,e)}static isTypedArray(t){return Qg(t)}static hasTangents(t){return Wo(t)}static getKeyframeOrder(t){return u_(t)}static sortedArray(t,e,n){return kd(t,e,n)}static flattenJSON(t,e,n,i){f_(t,e,n,i)}static subclip(t,e,n,i,s=30){return wy(t,e,n,i,s)}static makeClipAdditive(t,e=0,n=t,i=30){return Ty(t,e,n,i)}},dr=class{constructor(t,e,n,i){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=i!==void 0?i:new e.constructor(n),this.sampleValues=e,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,n=this._cachedIndex,i=e[n],s=e[n-1];t:{e:{let a;n:{i:if(!(t<i)){for(let o=n+2;;){if(i===void 0){if(t<s)break i;return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(s=i,i=e[++n],t<i)break e}a=e.length;break n}if(!(t>=s)){let o=e[1];t<o&&(n=2,s=o);for(let l=n-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(i=s,s=e[--n-1],t>=s)break e}a=n,n=0;break n}break t}for(;n<a;){let o=n+a>>>1;t<e[o]?a=o:n=o+1}if(i=e[n],s=e[n-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===void 0)return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,s,i)}return this.interpolate_(n,s,t,i)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,n=this.sampleValues,i=this.valueSize,s=t*i;for(let a=0;a!==i;++a)e[a]=n[s+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Bl=class extends dr{constructor(t,e,n,i){super(t,e,n,i),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Lr,endingEnd:Lr}}intervalChanged_(t,e,n){let i=this.parameterPositions,s=t-2,a=t+1,o=i[s],l=i[a];if(o===void 0)switch(this.getSettings_().endingStart){case Dr:s=t,o=2*e-n;break;case ya:s=i.length-2,o=e+i[s]-i[s+1];break;default:s=t,o=n}if(l===void 0)switch(this.getSettings_().endingEnd){case Dr:a=t,l=2*n-e;break;case ya:a=1,l=n+i[1]-i[0];break;default:a=t-1,l=e}let c=(n-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-n),this._offsetPrev=s*h,this._offsetNext=a*h}interpolate_(t,e,n,i){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,f=this._offsetNext,u=this._weightPrev,d=this._weightNext,p=(n-e)/(i-e),v=p*p,g=v*p,m=-u*g+2*u*v-u*p,E=(1+u)*g+(-1.5-2*u)*v+(-.5+u)*p+1,x=(-1-d)*g+(1.5+d)*v+.5*p,_=d*g-d*v;for(let y=0;y!==o;++y)s[y]=m*a[h+y]+E*a[c+y]+x*a[l+y]+_*a[f+y];return s}},ka=class extends dr{constructor(t,e,n,i){super(t,e,n,i)}interpolate_(t,e,n,i){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(n-e)/(i-e),f=1-h;for(let u=0;u!==o;++u)s[u]=a[c+u]*f+a[l+u]*h;return s}},zl=class extends dr{constructor(t,e,n,i){super(t,e,n,i)}interpolate_(t){return this.copySampleValue_(t-1)}},Hl=class extends dr{interpolate_(t,e,n,i){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,f=this.outTangents;if(!h||!f){let p=(n-e)/(i-e),v=1-p;for(let g=0;g!==o;++g)s[g]=a[c+g]*v+a[l+g]*p;return s}let u=o*2,d=t-1;for(let p=0;p!==o;++p){let v=a[c+p],g=a[l+p],m=d*u+p*2,E=f[m],x=f[m+1],_=t*u+p*2,y=h[_],S=h[_+1],w=Ry(n,e,E,y,i);s[p]=d_(w,v,x,S,g)}return s}};function d_(r,t,e,n,i){let s=1-r;return s*s*s*t+3*s*s*r*e+3*s*r*r*n+r*r*r*i}function Ay(r,t,e,n,i){let s=1-r;return 3*s*s*(e-t)+6*s*r*(n-e)+3*r*r*(i-n)}function Ry(r,t,e,n,i){let s=(r-t)/(i-t);for(let a=0;a<8;a++){let o=d_(s,t,e,n,i)-r;if(Math.abs(o)<1e-10)break;let l=Ay(s,t,e,n,i);if(Math.abs(l)<1e-10)break;s=Math.max(0,Math.min(1,s-o/l))}return s}var Bn=class{constructor(t,e,n,i){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Si(e,this.TimeBufferType),this.values=Si(n,this.ValueBufferType),this.setInterpolation(i||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,n;if(e.toJSON!==this.toJSON)n=e.toJSON(t);else{n={name:t.name,times:Si(t.times,Array),values:Si(t.values,Array)};let i=t.getInterpolation();i!==t.DefaultInterpolation&&(n.interpolation=i),Wo(t.settings)&&(n.settings={inTangents:Si(t.settings.inTangents,Array),outTangents:Si(t.settings.outTangents,Array)})}return n.type=t.ValueTypeName,n}InterpolantFactoryMethodDiscrete(t){return new zl(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new ka(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Bl(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new Hl(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case va:e=this.InterpolantFactoryMethodDiscrete;break;case jo:e=this.InterpolantFactoryMethodLinear;break;case zo:e=this.InterpolantFactoryMethodSmooth;break;case iu:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return Tt("KeyframeTrack:",n),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return va;case this.InterpolantFactoryMethodLinear:return jo;case this.InterpolantFactoryMethodSmooth:return zo;case this.InterpolantFactoryMethodBezier:return iu}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let n=0,i=e.length;n!==i;++n)e[n]+=t}return this}scale(t){if(t!==1){let e=this.times;for(let n=0,i=e.length;n!==i;++n)e[n]*=t;Wo(this.settings)&&(B0(this.settings.inTangents,t),B0(this.settings.outTangents,t))}return this}trim(t,e){let n=this.times,i=n.length,s=0,a=i-1;for(;s!==i&&n[s]<t;)++s;for(;a!==-1&&n[a]>e;)--a;if(++a,s!==0||a!==i){s>=a&&(a=Math.max(a,1),s=a-1);let o=this.getValueSize();this.times=n.slice(s,a),this.values=this.values.slice(s*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(kt("KeyframeTrack: Invalid value size in track.",this),t=!1);let n=this.times,i=this.values,s=n.length;s===0&&(kt("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==s;o++){let l=n[o];if(typeof l=="number"&&isNaN(l)){kt("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){kt("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(i!==void 0&&Qg(i))for(let o=0,l=i.length;o!==l;++o){let c=i[o];if(isNaN(c)){kt("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),n=this.getValueSize(),i=this.getInterpolation()===zo,s=t.length-1,a=1;for(let o=1;o<s;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(i)l=!0;else{let f=o*n,u=f-n,d=f+n;for(let p=0;p!==n;++p){let v=e[f+p];if(v!==e[u+p]||v!==e[d+p]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let f=o*n,u=a*n;for(let d=0;d!==n;++d)e[u+d]=e[f+d]}++a}}if(s>0){t[a]=t[s];for(let o=s*n,l=a*n,c=0;c!==n;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*n)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),n=this.constructor,i=new n(this.name,t,e);return i.createInterpolant=this.createInterpolant,Wo(this.settings)&&(i.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),i}};function B0(r,t){for(let e=0,n=r.length;e!==n;e+=2)r[e]*=t}Bn.prototype.ValueTypeName="";Bn.prototype.TimeBufferType=Float32Array;Bn.prototype.ValueBufferType=Float32Array;Bn.prototype.DefaultInterpolation=jo;var Xi=class extends Bn{constructor(t,e,n){super(t,e,n)}};Xi.prototype.ValueTypeName="bool";Xi.prototype.ValueBufferType=Array;Xi.prototype.DefaultInterpolation=va;Xi.prototype.InterpolantFactoryMethodLinear=void 0;Xi.prototype.InterpolantFactoryMethodSmooth=void 0;var Ga=class extends Bn{constructor(t,e,n,i){super(t,e,n,i)}};Ga.prototype.ValueTypeName="color";var ws=class extends Bn{constructor(t,e,n,i){super(t,e,n,i)}};ws.prototype.ValueTypeName="number";var kl=class extends dr{constructor(t,e,n,i){super(t,e,n,i)}interpolate_(t,e,n,i){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(n-e)/(i-e),c=t*o;for(let h=c+o;c!==h;c+=4)Ve.slerpFlat(s,0,a,c-o,a,c,l);return s}},Ts=class extends Bn{constructor(t,e,n,i){super(t,e,n,i)}InterpolantFactoryMethodLinear(t){return new kl(this.times,this.values,this.getValueSize(),t)}};Ts.prototype.ValueTypeName="quaternion";Ts.prototype.InterpolantFactoryMethodSmooth=void 0;var qi=class extends Bn{constructor(t,e,n){super(t,e,n)}};qi.prototype.ValueTypeName="string";qi.prototype.ValueBufferType=Array;qi.prototype.DefaultInterpolation=va;qi.prototype.InterpolantFactoryMethodLinear=void 0;qi.prototype.InterpolantFactoryMethodSmooth=void 0;var Va=class extends Bn{constructor(t,e,n,i){super(t,e,n,i)}};Va.prototype.ValueTypeName="vector";var kr=class{constructor(t="",e=-1,n=[],i=zc){this.name=t,this.tracks=n,this.duration=e,this.blendMode=i,this.uuid=Qn(),this.userData={},this.duration<0&&this.resetDuration()}static parse(t){let e=[],n=t.tracks,i=1/(t.fps||1);for(let a=0,o=n.length;a!==o;++a)e.push(Py(n[a]).scale(i));let s=new this(t.name,t.duration,e,t.blendMode);return s.uuid=t.uuid,s.userData=JSON.parse(t.userData||"{}"),s}static toJSON(t){let e=[],n=t.tracks,i={name:t.name,duration:t.duration,tracks:e,uuid:t.uuid,blendMode:t.blendMode,userData:JSON.stringify(t.userData)};for(let s=0,a=n.length;s!==a;++s)e.push(Bn.toJSON(n[s]));return i}static CreateFromMorphTargetSequence(t,e,n,i){let s=e.length,a=[];for(let o=0;o<s;o++){let l=[],c=[];l.push((o+s-1)%s,o,(o+1)%s),c.push(0,1,0);let h=u_(l);l=kd(l,1,h),c=kd(c,1,h),!i&&l[0]===0&&(l.push(s),c.push(c[0])),a.push(new ws(".morphTargetInfluences["+e[o].name+"]",l,c).scale(1/n))}return new this(t,-1,a)}static findByName(t,e){let n=t;if(!Array.isArray(t)){let i=t;n=i.geometry&&i.geometry.animations||i.animations}for(let i=0;i<n.length;i++)if(n[i].name===e)return n[i];return null}static CreateClipsFromMorphTargetSequences(t,e,n){let i={},s=/^([\w-]*?)([\d]+)$/;for(let o=0,l=t.length;o<l;o++){let c=t[o],h=c.name.match(s);if(h&&h.length>1){let f=h[1],u=i[f];u||(i[f]=u=[]),u.push(c)}}let a=[];for(let o in i)a.push(this.CreateFromMorphTargetSequence(o,i[o],e,n));return a}resetDuration(){let t=this.tracks,e=0;for(let n=0,i=t.length;n!==i;++n){let s=this.tracks[n];e=Math.max(e,s.times[s.times.length-1])}return this.duration=e,this}trim(){for(let t=0;t<this.tracks.length;t++)this.tracks[t].trim(0,this.duration);return this}validate(){let t=!0;for(let e=0;e<this.tracks.length;e++)t=t&&this.tracks[e].validate();return t}optimize(){for(let t=0;t<this.tracks.length;t++)this.tracks[t].optimize();return this}clone(){let t=[];for(let n=0;n<this.tracks.length;n++)t.push(this.tracks[n].clone());let e=new this.constructor(this.name,this.duration,t,this.blendMode);return e.userData=JSON.parse(JSON.stringify(this.userData)),e}toJSON(){return this.constructor.toJSON(this)}};function Cy(r){switch(r.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return ws;case"vector":case"vector2":case"vector3":case"vector4":return Va;case"color":return Ga;case"quaternion":return Ts;case"bool":case"boolean":return Xi;case"string":return qi}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+r)}function Py(r){if(r.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let t=Cy(r.type);if(r.times===void 0){let n=[],i=[];f_(r.keys,n,i,"value"),r.times=n,r.values=i}let e;return t.parse!==void 0?e=t.parse(r):e=new t(r.name,r.times,r.values,r.interpolation),Wo(r.settings)&&(e.settings={inTangents:Si(r.settings.inTangents,Float32Array),outTangents:Si(r.settings.outTangents,Float32Array)}),e}var Ei={enabled:!1,files:{},add:function(r,t){this.enabled!==!1&&(z0(r)||(this.files[r]=t))},get:function(r){if(this.enabled!==!1&&!z0(r))return this.files[r]},remove:function(r){delete this.files[r]},clear:function(){this.files={}}};function z0(r){try{let t=r.slice(r.indexOf(":")+1);return new URL(t).protocol==="blob:"}catch{return!1}}var Wa=class{constructor(t,e,n){let i=this,s=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=n,this._abortController=null,this.itemStart=function(h){o++,s===!1&&i.onStart!==void 0&&i.onStart(h,a,o),s=!0},this.itemEnd=function(h){a++,i.onProgress!==void 0&&i.onProgress(h,a,o),a===o&&(s=!1,i.onLoad!==void 0&&i.onLoad())},this.itemError=function(h){i.onError!==void 0&&i.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,f){return c.push(h,f),this},this.removeHandler=function(h){let f=c.indexOf(h);return f!==-1&&c.splice(f,2),this},this.getHandler=function(h){for(let f=0,u=c.length;f<u;f+=2){let d=c[f],p=c[f+1];if(d.global&&(d.lastIndex=0),d.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Fp=new Wa,vn=class{constructor(t){this.manager=t!==void 0?t:Fp,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let n=this;return new Promise(function(i,s){n.load(t,i,e,s)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}abort(){return this}};vn.DEFAULT_MATERIAL_NAME="__DEFAULT";var rr={},Gd=class extends Error{constructor(t,e){super(t),this.response=e}},pi=class extends vn{constructor(t){super(t),this.mimeType="",this.responseType="",this._abortController=new AbortController}load(t,e,n,i){t===void 0&&(t=""),this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let s=Ei.get(`file:${t}`);if(s!==void 0){this.manager.itemStart(t),setTimeout(()=>{e&&e(s),this.manager.itemEnd(t)},0);return}if(rr[t]!==void 0){rr[t].push({onLoad:e,onProgress:n,onError:i});return}rr[t]=[],rr[t].push({onLoad:e,onProgress:n,onError:i});let a=new Request(t,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin",signal:typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal}),o=this.mimeType,l=this.responseType;fetch(a).then(c=>{if(c.status===200||c.status===0){if(c.status===0&&Tt("FileLoader: HTTP Status 0 received."),typeof ReadableStream>"u"||c.body===void 0||c.body.getReader===void 0)return c;let h=rr[t],f=c.body.getReader(),u=c.headers.get("X-File-Size")||c.headers.get("Content-Length"),d=u?parseInt(u):0,p=d!==0,v=0,g=new ReadableStream({start(m){E();function E(){f.read().then(({done:x,value:_})=>{if(x)m.close();else{v+=_.byteLength;let y=new ProgressEvent("progress",{lengthComputable:p,loaded:v,total:d});for(let S=0,w=h.length;S<w;S++){let b=h[S];b.onProgress&&b.onProgress(y)}m.enqueue(_),E()}},x=>{m.error(x)})}}});return new Response(g)}else throw new Gd(`fetch for "${c.url}" responded with ${c.status}: ${c.statusText}`,c)}).then(c=>{switch(l){case"arraybuffer":return c.arrayBuffer();case"blob":return c.blob();case"document":return c.text().then(h=>new DOMParser().parseFromString(h,o));case"json":return c.json();default:if(o==="")return c.text();{let f=/charset="?([^;"\s]*)"?/i.exec(o),u=f&&f[1]?f[1].toLowerCase():void 0,d=new TextDecoder(u);return c.arrayBuffer().then(p=>d.decode(p))}}}).then(c=>{Ei.add(`file:${t}`,c);let h=rr[t];delete rr[t];for(let f=0,u=h.length;f<u;f++){let d=h[f];d.onLoad&&d.onLoad(c)}}).catch(c=>{let h=rr[t];if(h===void 0)throw this.manager.itemError(t),c;delete rr[t];for(let f=0,u=h.length;f<u;f++){let d=h[f];d.onError&&d.onError(c)}this.manager.itemError(t)}).finally(()=>{this.manager.itemEnd(t)}),this.manager.itemStart(t)}setResponseType(t){return this.responseType=t,this}setMimeType(t){return this.mimeType=t,this}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}},Su=class extends vn{constructor(t){super(t)}load(t,e,n,i){let s=this,a=new pi(this.manager);a.setPath(this.path),a.setRequestHeader(this.requestHeader),a.setWithCredentials(this.withCredentials),a.load(t,function(o){try{e(s.parse(JSON.parse(o)))}catch(l){i?i(l):kt(l),s.manager.itemError(t)}},n,i)}parse(t){let e=[];for(let n=0;n<t.length;n++){let i=kr.parse(t[n]);e.push(i)}return e}},bu=class extends vn{constructor(t){super(t)}load(t,e,n,i){let s=this,a=[],o=new Ms,l=new pi(this.manager);l.setPath(this.path),l.setResponseType("arraybuffer"),l.setRequestHeader(this.requestHeader),l.setWithCredentials(s.withCredentials);let c=0;function h(f){l.load(t[f],function(u){let d=s.parse(u,!0);a[f]={width:d.width,height:d.height,format:d.format,mipmaps:d.mipmaps},c+=1,c===6&&(d.mipmapCount===1&&(o.minFilter=ye),o.image=a,o.format=d.format,o.needsUpdate=!0,e&&e(o))},n,i)}if(Array.isArray(t))for(let f=0,u=t.length;f<u;++f)h(f);else l.load(t,function(f){let u=s.parse(f,!0);if(u.isCubemap){let d=u.mipmaps.length/u.mipmapCount;for(let p=0;p<d;p++){a[p]={mipmaps:[]};for(let v=0;v<u.mipmapCount;v++)a[p].mipmaps.push(u.mipmaps[p*u.mipmapCount+v]),a[p].format=u.format,a[p].width=u.width,a[p].height=u.height}o.image=a}else o.image.width=u.width,o.image.height=u.height,o.mipmaps=u.mipmaps;u.mipmapCount===1&&(o.minFilter=ye),o.format=u.format,o.needsUpdate=!0,e&&e(o)},n,i);return o}},ua=new WeakMap,Gr=class extends vn{constructor(t){super(t)}load(t,e,n,i){this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let s=this,a=Ei.get(`image:${t}`);if(a!==void 0){if(a.complete===!0)s.manager.itemStart(t),setTimeout(function(){e&&e(a),s.manager.itemEnd(t)},0);else{let f=ua.get(a);f===void 0&&(f=[],ua.set(a,f)),f.push({onLoad:e,onError:i})}return a}let o=Sa("img");function l(){h(),e&&e(this);let f=ua.get(this)||[];for(let u=0;u<f.length;u++){let d=f[u];d.onLoad&&d.onLoad(this)}ua.delete(this),s.manager.itemEnd(t)}function c(f){h(),i&&i(f),Ei.remove(`image:${t}`);let u=ua.get(this)||[];for(let d=0;d<u.length;d++){let p=u[d];p.onError&&p.onError(f)}ua.delete(this),s.manager.itemError(t),s.manager.itemEnd(t)}function h(){o.removeEventListener("load",l,!1),o.removeEventListener("error",c,!1)}return o.addEventListener("load",l,!1),o.addEventListener("error",c,!1),t.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),Ei.add(`image:${t}`,o),s.manager.itemStart(t),o.src=t,o}},Eu=class extends vn{constructor(t){super(t)}load(t,e,n,i){let s=new Or;s.colorSpace=De;let a=new Gr(this.manager);a.setCrossOrigin(this.crossOrigin),a.setPath(this.path);let o=0;function l(c){a.load(t[c],function(h){s.images[c]=h,o++,o===6&&(s.needsUpdate=!0,e&&e(s))},void 0,i)}for(let c=0;c<t.length;++c)l(c);return s}},wu=class extends vn{constructor(t){super(t)}load(t,e,n,i){let s=this,a=new xn,o=new pi(this.manager);return o.setResponseType("arraybuffer"),o.setRequestHeader(this.requestHeader),o.setPath(this.path),o.setWithCredentials(s.withCredentials),o.load(t,function(l){let c;try{c=s.parse(l)}catch(h){i!==void 0?i(h):kt(h);return}s._applyTexData(a,c),e&&e(a,c)},n,i),a}createDataTexture(t){let e=new xn;return this._applyTexData(e,this.parse(t)),e}_applyTexData(t,e){e.image!==void 0?t.image=e.image:e.data!==void 0&&(t.image.width=e.width,t.image.height=e.height,t.image.data=e.data),t.wrapS=e.wrapS!==void 0?e.wrapS:Un,t.wrapT=e.wrapT!==void 0?e.wrapT:Un,t.magFilter=e.magFilter!==void 0?e.magFilter:ye,t.minFilter=e.minFilter!==void 0?e.minFilter:ye,t.anisotropy=e.anisotropy!==void 0?e.anisotropy:1,e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.mipmaps!==void 0&&(t.mipmaps=e.mipmaps,t.minFilter=mn),e.mipmapCount===1&&(t.minFilter=ye),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),t.needsUpdate=!0}},Tu=class extends vn{constructor(t){super(t)}load(t,e,n,i){let s=new We,a=new Gr(this.manager);return a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(t,function(o){s.image=o,s.needsUpdate=!0,e!==void 0&&e(s)},n,i),s}},Pi=class extends _e{constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new ct(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},As=class extends Pi{constructor(t,e,n){super(t,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(_e.DEFAULT_UP),this.updateMatrix(),this.groundColor=new ct(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},Cd=new Gt,H0=new I,k0=new I,Rs=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new it(512,512),this.mapType=ln,this.map=null,this.mapPass=null,this.matrix=new Gt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Vi,this._frameExtents=new it(1,1),this._viewportCount=1,this._viewports=[new ce(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;H0.setFromMatrixPosition(t.matrixWorld),e.position.copy(H0),k0.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(k0),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,n,i){Cd.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),n.setFromProjectionMatrix(Cd,t.coordinateSystem,t.reversedDepth);let s=this._frameExtents,a=i?i.z/s.x:1,o=i?i.w/s.y:1,l=i?i.x/s.x:0,c=i?i.y/s.y:0;t.coordinateSystem===Nr||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(Cd)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.biasNode=t.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},Yh=new I,Zh=new Ve,ki=new I,Cs=class extends _e{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Gt,this.projectionMatrix=new Gt,this.projectionMatrixInverse=new Gt,this.coordinateSystem=Wn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(Yh,Zh,ki),ki.x===1&&ki.y===1&&ki.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Yh,Zh,ki.set(1,1,1)).invert()}updateWorldMatrix(t,e,n=!1){super.updateWorldMatrix(t,e,n),this.matrixWorld.decompose(Yh,Zh,ki),ki.x===1&&ki.y===1&&ki.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Yh,Zh,ki.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},Pr=new I,G0=new it,V0=new it,Ge=class extends Cs{constructor(t=50,e=1,n=.1,i=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=ps*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(fs*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return ps*2*Math.atan(Math.tan(fs*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,n){Pr.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Pr.x,Pr.y).multiplyScalar(-t/Pr.z),Pr.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Pr.x,Pr.y).multiplyScalar(-t/Pr.z)}getViewSize(t,e){return this.getViewBounds(t,G0,V0),e.subVectors(V0,G0)}setViewOffset(t,e,n,i,s,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=i,this.view.width=s,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(fs*.5*this.fov)/this.zoom,n=2*e,i=this.aspect*n,s=-.5*i,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;s+=a.offsetX*i/l,e-=a.offsetY*n/c,i*=a.width/l,n*=a.height/c}let o=this.filmOffset;o!==0&&(s+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+i,e,e-n,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}},Vd=class extends Rs{constructor(){super(new Ge(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(t){let e=this.camera,n=ps*2*t.angle*this.focus,i=this.mapSize.width/this.mapSize.height*this.aspect,s=t.distance||e.far;(n!==e.fov||i!==e.aspect||s!==e.far)&&(e.fov=n,e.aspect=i,e.far=s,e.updateProjectionMatrix()),super.updateMatrices(t)}copy(t){return super.copy(t),this.focus=t.focus,this.aspect=t.aspect,this}toJSON(){let t=super.toJSON();return t.focus=this.focus,t.aspect=this.aspect,t}},Gl=class extends Pi{constructor(t,e,n=0,i=Math.PI/3,s=0,a=2){super(t,e),this.isSpotLight=!0,this.type="SpotLight",this.position.copy(_e.DEFAULT_UP),this.updateMatrix(),this.target=new _e,this.distance=n,this.angle=i,this.penumbra=s,this.decay=a,this.map=null,this.shadow=new Vd}get power(){return this.intensity*Math.PI}set power(t){this.intensity=t/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.distance=t.distance,this.angle=t.angle,this.penumbra=t.penumbra,this.decay=t.decay,this.target=t.target.clone(),this.map=t.map,this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.distance=this.distance,e.object.angle=this.angle,e.object.decay=this.decay,e.object.penumbra=this.penumbra,e.object.target=this.target.uuid,this.map&&this.map.isTexture&&(e.object.map=this.map.toJSON(t).uuid),e.object.shadow=this.shadow.toJSON(),e}},Wd=class extends Rs{constructor(){super(new Ge(90,1,.5,500)),this.isPointLightShadow=!0}},Vl=class extends Pi{constructor(t,e,n=0,i=2){super(t,e),this.isPointLight=!0,this.type="PointLight",this.distance=n,this.decay=i,this.shadow=new Wd}get power(){return this.intensity*4*Math.PI}set power(t){this.intensity=t/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.distance=t.distance,this.decay=t.decay,this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.distance=this.distance,e.object.decay=this.decay,e.object.shadow=this.shadow.toJSON(),e}},mi=class extends Cs{constructor(t=-1,e=1,n=1,i=-1,s=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=i,this.near=s,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,i,s,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=i,this.view.width=s,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,i=(this.top+this.bottom)/2,s=n-t,a=n+t,o=i+e,l=i-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=c*this.view.offsetX,a=s+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(s,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},Xd=class extends Rs{constructor(){super(new mi(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Ps=class extends Pi{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(_e.DEFAULT_UP),this.updateMatrix(),this.target=new _e,this.shadow=new Xd}dispose(){super.dispose(),this.shadow.dispose()}copy(t){return super.copy(t),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}},Wl=class extends Pi{constructor(t,e){super(t,e),this.isAmbientLight=!0,this.type="AmbientLight"}},Xl=class extends Pi{constructor(t,e,n=10,i=10){super(t,e),this.isRectAreaLight=!0,this.type="RectAreaLight",this.width=n,this.height=i}get power(){return this.intensity*this.width*this.height*Math.PI}set power(t){this.intensity=t/(this.width*this.height*Math.PI)}copy(t){return super.copy(t),this.width=t.width,this.height=t.height,this}toJSON(t){let e=super.toJSON(t);return e.object.width=this.width,e.object.height=this.height,e}},Xa=class{constructor(){this.isSphericalHarmonics3=!0,this.coefficients=[];for(let t=0;t<9;t++)this.coefficients.push(new I)}set(t){for(let e=0;e<9;e++)this.coefficients[e].copy(t[e]);return this}zero(){for(let t=0;t<9;t++)this.coefficients[t].set(0,0,0);return this}getAt(t,e){let n=t.x,i=t.y,s=t.z,a=this.coefficients;return e.copy(a[0]).multiplyScalar(.282095),e.addScaledVector(a[1],.488603*i),e.addScaledVector(a[2],.488603*s),e.addScaledVector(a[3],.488603*n),e.addScaledVector(a[4],1.092548*(n*i)),e.addScaledVector(a[5],1.092548*(i*s)),e.addScaledVector(a[6],.315392*(3*s*s-1)),e.addScaledVector(a[7],1.092548*(n*s)),e.addScaledVector(a[8],.546274*(n*n-i*i)),e}getIrradianceAt(t,e){let n=t.x,i=t.y,s=t.z,a=this.coefficients;return e.copy(a[0]).multiplyScalar(.886227),e.addScaledVector(a[1],2*.511664*i),e.addScaledVector(a[2],2*.511664*s),e.addScaledVector(a[3],2*.511664*n),e.addScaledVector(a[4],2*.429043*n*i),e.addScaledVector(a[5],2*.429043*i*s),e.addScaledVector(a[6],.743125*s*s-.247708),e.addScaledVector(a[7],2*.429043*n*s),e.addScaledVector(a[8],.429043*(n*n-i*i)),e}add(t){for(let e=0;e<9;e++)this.coefficients[e].add(t.coefficients[e]);return this}addScaledSH(t,e){for(let n=0;n<9;n++)this.coefficients[n].addScaledVector(t.coefficients[n],e);return this}scale(t){for(let e=0;e<9;e++)this.coefficients[e].multiplyScalar(t);return this}lerp(t,e){for(let n=0;n<9;n++)this.coefficients[n].lerp(t.coefficients[n],e);return this}equals(t){for(let e=0;e<9;e++)if(!this.coefficients[e].equals(t.coefficients[e]))return!1;return!0}copy(t){return this.set(t.coefficients)}clone(){return new this.constructor().copy(this)}fromArray(t,e=0){let n=this.coefficients;for(let i=0;i<9;i++)n[i].fromArray(t,e+i*3);return this}toArray(t=[],e=0){let n=this.coefficients;for(let i=0;i<9;i++)n[i].toArray(t,e+i*3);return t}static getBasisAt(t,e){let n=t.x,i=t.y,s=t.z;e[0]=.282095,e[1]=.488603*i,e[2]=.488603*s,e[3]=.488603*n,e[4]=1.092548*n*i,e[5]=1.092548*i*s,e[6]=.315392*(3*s*s-1),e[7]=1.092548*n*s,e[8]=.546274*(n*n-i*i)}},ql=class extends Pi{constructor(t=new Xa,e=1){super(void 0,e),this.isLightProbe=!0,this.sh=t}copy(t){return super.copy(t),this.sh.copy(t.sh),this}toJSON(t){let e=super.toJSON(t);return e.object.sh=this.sh.toArray(),e}},W0={},Yl=class r extends vn{constructor(t){super(t),this.textures={}}load(t,e,n,i){let s=this,a=new pi(s.manager);a.setPath(s.path),a.setRequestHeader(s.requestHeader),a.setWithCredentials(s.withCredentials),a.load(t,function(o){try{e(s.parse(JSON.parse(o)))}catch(l){i?i(l):kt(l),s.manager.itemError(t)}},n,i)}parse(t){let e=this.createMaterialFromType(t.type);return e.fromJSON(t,this.textures),e}setTextures(t){return this.textures=t,this}createMaterialFromType(t){return r.createMaterialFromType(t)}static createMaterialFromType(t){let n={ShadowMaterial:Pl,SpriteMaterial:Ra,RawShaderMaterial:Hr,ShaderMaterial:Te,PointsMaterial:Pa,MeshPhysicalMaterial:Il,MeshStandardMaterial:Ee,MeshPhongMaterial:Ll,MeshToonMaterial:Dl,MeshNormalMaterial:Nl,MeshLambertMaterial:Fl,MeshDepthMaterial:za,MeshDistanceMaterial:Ha,MeshBasicMaterial:On,MeshMatcapMaterial:Ul,LineDashedMaterial:Ol,LineBasicMaterial:dn,Material:rn,...W0}[t],i;return n===void 0?(Gi(`MaterialLoader: Unknown material type "${t}". Use .registerMaterial() before starting the deserialization process.`),i=new rn):i=new n,i}static registerMaterial(t,e){W0[t]=e}},qa=class{static extractUrlBase(t){let e=t.lastIndexOf("/");return e===-1?"./":t.slice(0,e+1)}static resolveURL(t,e){return typeof t!="string"||t===""?"":(/^https?:\/\//i.test(e)&&/^\//.test(t)&&(e=e.replace(/(^https?:\/\/[^\/]+).*/i,"$1")),/^(https?:)?\/\//i.test(t)||/^data:.*,.*$/i.test(t)||/^blob:.*$/i.test(t)?t:e+t)}},Zl=class extends Dt{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}},$l=class extends vn{constructor(t){super(t)}load(t,e,n,i){let s=this,a=new pi(s.manager);a.setPath(s.path),a.setRequestHeader(s.requestHeader),a.setWithCredentials(s.withCredentials),a.load(t,function(o){try{e(s.parse(JSON.parse(o)))}catch(l){i?i(l):kt(l),s.manager.itemError(t)}},n,i)}parse(t){let e={},n={};function i(d,p){if(e[p]!==void 0)return e[p];let g=d.interleavedBuffers[p],m=s(d,g.buffer),E=ga(g.type,m),x=new vs(E,g.stride);return x.uuid=g.uuid,g.usage!==void 0&&x.setUsage(g.usage),e[p]=x,x}function s(d,p){if(n[p]!==void 0)return n[p];let g=d.arrayBuffers[p],m=new Uint32Array(g).buffer;return n[p]=m,m}let a=t.isInstancedBufferGeometry?new Zl:new Dt,o=t.data.index;if(o!==void 0){let d=ga(o.type,o.array);a.setIndex(new ae(d,1))}let l=t.data.attributes;for(let d in l){let p=l[d],v;if(p.isInterleavedBufferAttribute){let g=i(t.data,p.data);v=new Ur(g,p.itemSize,p.offset,p.normalized)}else{let g=ga(p.type,p.array),m=p.isInstancedBufferAttribute?Yn:ae;v=new m(g,p.itemSize,p.normalized)}p.name!==void 0&&(v.name=p.name),p.usage!==void 0&&v.setUsage(p.usage),p.gpuType!==void 0&&(v.gpuType=p.gpuType),a.setAttribute(d,v)}let c=t.data.morphAttributes;if(c)for(let d in c){let p=c[d],v=[];for(let g=0,m=p.length;g<m;g++){let E=p[g],x;if(E.isInterleavedBufferAttribute){let _=i(t.data,E.data);x=new Ur(_,E.itemSize,E.offset,E.normalized)}else{let _=ga(E.type,E.array);x=new ae(_,E.itemSize,E.normalized)}E.name!==void 0&&(x.name=E.name),E.usage!==void 0&&x.setUsage(E.usage),E.gpuType!==void 0&&(x.gpuType=E.gpuType),v.push(x)}a.morphAttributes[d]=v}t.data.morphTargetsRelative&&(a.morphTargetsRelative=!0);let f=t.data.groups||t.data.drawcalls||t.data.offsets;if(f!==void 0)for(let d=0,p=f.length;d!==p;++d){let v=f[d];a.addGroup(v.start,v.count,v.materialIndex)}let u=t.data.boundingSphere;return u!==void 0&&(a.boundingSphere=new tn().fromJSON(u)),t.name&&(a.name=t.name),t.userData&&(a.userData=t.userData),a}},Pd={},Au=class extends vn{constructor(t){super(t)}load(t,e,n,i){let s=this,a=this.path===""?qa.extractUrlBase(t):this.path;this.resourcePath=this.resourcePath||a;let o=new pi(this.manager);o.setPath(this.path),o.setRequestHeader(this.requestHeader),o.setWithCredentials(this.withCredentials),o.load(t,function(l){let c=null;try{c=JSON.parse(l)}catch(f){i!==void 0&&i(f),kt("ObjectLoader: Can't parse "+t+".",f.message);return}let h=c.metadata;if(h===void 0||h.type===void 0||h.type.toLowerCase()==="geometry"){i!==void 0&&i(new Error("THREE.ObjectLoader: Can't load "+t)),kt("ObjectLoader: Can't load "+t);return}s.parse(c,e)},n,i)}async loadAsync(t,e){let n=this,i=this.path===""?qa.extractUrlBase(t):this.path;this.resourcePath=this.resourcePath||i;let s=new pi(this.manager);s.setPath(this.path),s.setRequestHeader(this.requestHeader),s.setWithCredentials(this.withCredentials);let a=await s.loadAsync(t,e),o;try{o=JSON.parse(a)}catch(c){throw new Error("THREE.ObjectLoader: Can't parse "+t+". "+c.message)}let l=o.metadata;if(l===void 0||l.type===void 0||l.type.toLowerCase()==="geometry")throw new Error("THREE.ObjectLoader: Can't load "+t);return await n.parseAsync(o)}parse(t,e){let n=this.parseAnimations(t.animations),i=this.parseShapes(t.shapes),s=this.parseGeometries(t.geometries,i),a=this.parseImages(t.images,function(){e!==void 0&&e(c)}),o=this.parseTextures(t.textures,a),l=this.parseMaterials(t.materials,o),c=this.parseObject(t.object,s,l,o,n),h=this.parseSkeletons(t.skeletons,c);if(this.bindSkeletons(c,h),this.bindLightTargets(c),e!==void 0){let f=!1;for(let u in a)if(a[u].data instanceof HTMLImageElement){f=!0;break}f===!1&&e(c)}return c}async parseAsync(t){let e=this.parseAnimations(t.animations),n=this.parseShapes(t.shapes),i=this.parseGeometries(t.geometries,n),s=await this.parseImagesAsync(t.images),a=this.parseTextures(t.textures,s),o=this.parseMaterials(t.materials,a),l=this.parseObject(t.object,i,o,a,e),c=this.parseSkeletons(t.skeletons,l);return this.bindSkeletons(l,c),this.bindLightTargets(l),l}static registerGeometry(t,e){Pd[t]=e}parseShapes(t){let e={};if(t!==void 0)for(let n=0,i=t.length;n<i;n++){let s=new zr().fromJSON(t[n]);e[s.uuid]=s}return e}parseSkeletons(t,e){let n={},i={};if(e.traverse(function(s){s.isBone&&(i[s.uuid]=s)}),t!==void 0)for(let s=0,a=t.length;s<a;s++){let o=new rl().fromJSON(t[s],i);n[o.uuid]=o}return n}parseGeometries(t,e){let n={};if(t!==void 0){let i=new $l;for(let s=0,a=t.length;s<a;s++){let o,l=t[s];switch(l.type){case"BufferGeometry":case"InstancedBufferGeometry":o=i.parse(l);break;default:l.type in U0?o=U0[l.type].fromJSON(l,e):l.type in Pd?o=Pd[l.type].fromJSON(l,e):Tt(`ObjectLoader: Unknown geometry type "${l.type}". Use .registerGeometry() before starting the deserialization process.`)}o.uuid=l.uuid,l.name!==void 0&&(o.name=l.name),l.userData!==void 0&&(o.userData=l.userData),n[l.uuid]=o}}return n}parseMaterials(t,e){let n={},i={};if(t!==void 0){let s=new Yl;s.setTextures(e);for(let a=0,o=t.length;a<o;a++){let l=t[a];n[l.uuid]===void 0&&(n[l.uuid]=s.parse(l)),i[l.uuid]=n[l.uuid]}}return i}parseAnimations(t){let e={};if(t!==void 0)for(let n=0;n<t.length;n++){let i=t[n],s=kr.parse(i);e[s.uuid]=s}return e}parseImages(t,e){let n=this,i={},s;function a(l){return l=n.manager.resolveURL(l),n.manager.itemStart(l),s.load(l,function(){n.manager.itemEnd(l)},void 0,function(){n.manager.itemError(l),n.manager.itemEnd(l)})}function o(l){if(typeof l=="string"){let c=l,h=/^(\/\/)|([a-z]+:(\/\/)?)/i.test(c)?c:n.resourcePath+c;return a(h)}else return l.data?{data:ga(l.type,l.data),width:l.width,height:l.height}:null}if(t!==void 0&&t.length>0){let l=new Wa(e);s=new Gr(l),s.setCrossOrigin(this.crossOrigin);for(let c=0,h=t.length;c<h;c++){let f=t[c],u=f.url;if(Array.isArray(u)){let d=[];for(let p=0,v=u.length;p<v;p++){let g=u[p],m=o(g);m!==null&&(m instanceof HTMLImageElement?d.push(m):d.push(new xn(m.data,m.width,m.height)))}i[f.uuid]=new hi(d)}else{let d=o(f.url);i[f.uuid]=new hi(d)}}}return i}async parseImagesAsync(t){let e=this,n={},i;async function s(a){if(typeof a=="string"){let o=a,l=/^(\/\/)|([a-z]+:(\/\/)?)/i.test(o)?o:e.resourcePath+o;return await i.loadAsync(l)}else return a.data?{data:ga(a.type,a.data),width:a.width,height:a.height}:null}if(t!==void 0&&t.length>0){i=new Gr(this.manager),i.setCrossOrigin(this.crossOrigin);for(let a=0,o=t.length;a<o;a++){let l=t[a],c=l.url;if(Array.isArray(c)){let h=[];for(let f=0,u=c.length;f<u;f++){let d=c[f],p=await s(d);p!==null&&(p instanceof HTMLImageElement?h.push(p):h.push(new xn(p.data,p.width,p.height)))}n[l.uuid]=new hi(h)}else{let h=await s(l.url);n[l.uuid]=new hi(h)}}}return n}parseTextures(t,e){function n(s,a){return typeof s=="number"?s:(Tt("ObjectLoader.parseTexture: Constant should be in numeric form.",s),a[s])}let i={};if(t!==void 0)for(let s=0,a=t.length;s<a;s++){let o=t[s];o.image===void 0&&Tt('ObjectLoader: No "image" specified for',o.uuid),e[o.image]===void 0&&Tt("ObjectLoader: Undefined image",o.image);let l=e[o.image],c=l.data,h;Array.isArray(c)?(h=new Or,c.length===6&&(h.needsUpdate=!0)):(c&&c.data?h=new xn:h=new We,c&&(h.needsUpdate=!0)),h.source=l,h.uuid=o.uuid,o.name!==void 0&&(h.name=o.name),o.mapping!==void 0&&(h.mapping=n(o.mapping,Iy)),o.channel!==void 0&&(h.channel=o.channel),o.offset!==void 0&&h.offset.fromArray(o.offset),o.repeat!==void 0&&h.repeat.fromArray(o.repeat),o.center!==void 0&&h.center.fromArray(o.center),o.rotation!==void 0&&(h.rotation=o.rotation),o.wrap!==void 0&&(h.wrapS=n(o.wrap[0],X0),h.wrapT=n(o.wrap[1],X0)),o.format!==void 0&&(h.format=o.format),o.internalFormat!==void 0&&(h.internalFormat=o.internalFormat),o.type!==void 0&&(h.type=o.type),o.colorSpace!==void 0&&(h.colorSpace=o.colorSpace),o.minFilter!==void 0&&(h.minFilter=n(o.minFilter,q0)),o.magFilter!==void 0&&(h.magFilter=n(o.magFilter,q0)),o.anisotropy!==void 0&&(h.anisotropy=o.anisotropy),o.flipY!==void 0&&(h.flipY=o.flipY),o.generateMipmaps!==void 0&&(h.generateMipmaps=o.generateMipmaps),o.premultiplyAlpha!==void 0&&(h.premultiplyAlpha=o.premultiplyAlpha),o.unpackAlignment!==void 0&&(h.unpackAlignment=o.unpackAlignment),o.compareFunction!==void 0&&(h.compareFunction=o.compareFunction),o.normalized!==void 0&&(h.normalized=o.normalized),o.userData!==void 0&&(h.userData=o.userData),i[o.uuid]=h}return i}parseObject(t,e,n,i,s){let a;function o(u){return e[u]===void 0&&Tt("ObjectLoader: Undefined geometry",u),e[u]}function l(u){if(u!==void 0){if(Array.isArray(u)){let d=[];for(let p=0,v=u.length;p<v;p++){let g=u[p];n[g]===void 0&&Tt("ObjectLoader: Undefined material",g),d.push(n[g])}return d}return n[u]===void 0&&Tt("ObjectLoader: Undefined material",u),n[u]}}function c(u){return i[u]===void 0&&Tt("ObjectLoader: Undefined texture",u),i[u]}let h,f;switch(t.type){case"Scene":a=new Ti,t.background!==void 0&&(Number.isInteger(t.background)?a.background=new ct(t.background):a.background=c(t.background)),t.environment!==void 0&&(a.environment=c(t.environment)),t.fog!==void 0&&(t.fog.type==="Fog"?a.fog=new xs(t.fog.color,t.fog.near,t.fog.far):t.fog.type==="FogExp2"&&(a.fog=new tl(t.fog.color,t.fog.density)),t.fog.name!==""&&(a.fog.name=t.fog.name)),t.backgroundBlurriness!==void 0&&(a.backgroundBlurriness=t.backgroundBlurriness),t.backgroundIntensity!==void 0&&(a.backgroundIntensity=t.backgroundIntensity),t.backgroundRotation!==void 0&&a.backgroundRotation.fromArray(t.backgroundRotation),t.environmentIntensity!==void 0&&(a.environmentIntensity=t.environmentIntensity),t.environmentRotation!==void 0&&a.environmentRotation.fromArray(t.environmentRotation);break;case"PerspectiveCamera":a=new Ge(t.fov,t.aspect,t.near,t.far),t.focus!==void 0&&(a.focus=t.focus),t.zoom!==void 0&&(a.zoom=t.zoom),t.filmGauge!==void 0&&(a.filmGauge=t.filmGauge),t.filmOffset!==void 0&&(a.filmOffset=t.filmOffset),t.view!==void 0&&(a.view=Object.assign({},t.view));break;case"OrthographicCamera":a=new mi(t.left,t.right,t.top,t.bottom,t.near,t.far),t.zoom!==void 0&&(a.zoom=t.zoom),t.view!==void 0&&(a.view=Object.assign({},t.view));break;case"AmbientLight":a=new Wl(t.color,t.intensity);break;case"DirectionalLight":a=new Ps(t.color,t.intensity),a.target=t.target||"";break;case"PointLight":a=new Vl(t.color,t.intensity,t.distance,t.decay);break;case"RectAreaLight":a=new Xl(t.color,t.intensity,t.width,t.height);break;case"SpotLight":a=new Gl(t.color,t.intensity,t.distance,t.angle,t.penumbra,t.decay),a.target=t.target||"";break;case"HemisphereLight":a=new As(t.color,t.groundColor,t.intensity);break;case"LightProbe":let u=new Xa().fromArray(t.sh);a=new ql(u,t.intensity);break;case"SkinnedMesh":h=o(t.geometry),f=l(t.material),a=new il(h,f),t.bindMode!==void 0&&(a.bindMode=t.bindMode),t.bindMatrix!==void 0&&a.bindMatrix.fromArray(t.bindMatrix),t.skeleton!==void 0&&(a.skeleton=t.skeleton);break;case"Mesh":h=o(t.geometry),f=l(t.material),a=new ne(h,f);break;case"InstancedMesh":h=o(t.geometry),f=l(t.material);let d=t.count,p=t.instanceMatrix,v=t.instanceColor;a=new Ai(h,f,d),a.instanceMatrix=new Yn(new Float32Array(p.array),16),v!==void 0&&(a.instanceColor=new Yn(new Float32Array(v.array),v.itemSize));break;case"BatchedMesh":h=o(t.geometry),f=l(t.material),a=new al(t.maxInstanceCount,t.maxVertexCount,t.maxIndexCount,f),a.geometry=h,a.perObjectFrustumCulled=t.perObjectFrustumCulled,a.sortObjects=t.sortObjects,a._drawRanges=t.drawRanges,a._reservedRanges=t.reservedRanges,a._geometryInfo=t.geometryInfo.map(g=>{let m=null,E=null;return g.boundingBox!==void 0&&(m=new $e().fromJSON(g.boundingBox)),g.boundingSphere!==void 0&&(E=new tn().fromJSON(g.boundingSphere)),{...g,boundingBox:m,boundingSphere:E}}),a._instanceInfo=t.instanceInfo,a._availableInstanceIds=t._availableInstanceIds,a._availableGeometryIds=t._availableGeometryIds,a._nextIndexStart=t.nextIndexStart,a._nextVertexStart=t.nextVertexStart,a._geometryCount=t.geometryCount,a._maxInstanceCount=t.maxInstanceCount,a._maxVertexCount=t.maxVertexCount,a._maxIndexCount=t.maxIndexCount,a._geometryInitialized=t.geometryInitialized,a._matricesTexture=c(t.matricesTexture.uuid),a._indirectTexture=c(t.indirectTexture.uuid),t.colorsTexture!==void 0&&(a._colorsTexture=c(t.colorsTexture.uuid)),t.boundingSphere!==void 0&&(a.boundingSphere=new tn().fromJSON(t.boundingSphere)),t.boundingBox!==void 0&&(a.boundingBox=new $e().fromJSON(t.boundingBox));break;case"LOD":a=new nl;break;case"Line":a=new Ri(o(t.geometry),l(t.material));break;case"LineLoop":a=new ol(o(t.geometry),l(t.material));break;case"LineSegments":a=new ti(o(t.geometry),l(t.material));break;case"PointCloud":case"Points":a=new ys(o(t.geometry),l(t.material));break;case"Sprite":a=new el(l(t.material));break;case"Group":a=new ar;break;case"Bone":a=new Ca;break;default:a=new _e}if(a.uuid=t.uuid,t.name!==void 0&&(a.name=t.name),t.matrix!==void 0?(a.matrix.fromArray(t.matrix),t.matrixAutoUpdate!==void 0&&(a.matrixAutoUpdate=t.matrixAutoUpdate),a.matrixAutoUpdate&&a.matrix.decompose(a.position,a.quaternion,a.scale)):(t.position!==void 0&&a.position.fromArray(t.position),t.rotation!==void 0&&a.rotation.fromArray(t.rotation),t.quaternion!==void 0&&a.quaternion.fromArray(t.quaternion),t.scale!==void 0&&a.scale.fromArray(t.scale)),t.up!==void 0&&a.up.fromArray(t.up),t.pivot!==void 0&&(a.pivot=new I().fromArray(t.pivot)),t.morphTargetDictionary!==void 0&&(a.morphTargetDictionary=Object.assign({},t.morphTargetDictionary)),t.morphTargetInfluences!==void 0&&(a.morphTargetInfluences=t.morphTargetInfluences.slice()),t.castShadow!==void 0&&(a.castShadow=t.castShadow),t.receiveShadow!==void 0&&(a.receiveShadow=t.receiveShadow),t.shadow&&(t.shadow.intensity!==void 0&&(a.shadow.intensity=t.shadow.intensity),t.shadow.bias!==void 0&&(a.shadow.bias=t.shadow.bias),t.shadow.normalBias!==void 0&&(a.shadow.normalBias=t.shadow.normalBias),t.shadow.radius!==void 0&&(a.shadow.radius=t.shadow.radius),t.shadow.blurSamples!==void 0&&(a.shadow.blurSamples=t.shadow.blurSamples),t.shadow.focus!==void 0&&(a.shadow.focus=t.shadow.focus),t.shadow.aspect!==void 0&&(a.shadow.aspect=t.shadow.aspect),t.shadow.mapSize!==void 0&&a.shadow.mapSize.fromArray(t.shadow.mapSize),t.shadow.camera!==void 0&&(a.shadow.camera=this.parseObject(t.shadow.camera))),t.visible!==void 0&&(a.visible=t.visible),t.frustumCulled!==void 0&&(a.frustumCulled=t.frustumCulled),t.renderOrder!==void 0&&(a.renderOrder=t.renderOrder),t.static!==void 0&&(a.static=t.static),t.userData!==void 0&&(a.userData=t.userData),t.layers!==void 0&&(a.layers.mask=t.layers),t.children!==void 0){let u=t.children;for(let d=0;d<u.length;d++)a.add(this.parseObject(u[d],e,n,i,s))}if(t.animations!==void 0){let u=t.animations;for(let d=0;d<u.length;d++){let p=u[d];a.animations.push(s[p])}}if(t.type==="LOD"){t.autoUpdate!==void 0&&(a.autoUpdate=t.autoUpdate);let u=t.levels;for(let d=0;d<u.length;d++){let p=u[d],v=a.getObjectByProperty("uuid",p.object);v!==void 0&&a.addLevel(v,p.distance,p.hysteresis)}}return a}bindSkeletons(t,e){Object.keys(e).length!==0&&t.traverse(function(n){if(n.isSkinnedMesh===!0&&n.skeleton!==void 0){let i=e[n.skeleton];i===void 0?Tt("ObjectLoader: No skeleton found with UUID:",n.skeleton):n.bind(i,n.bindMatrix)}})}bindLightTargets(t){t.traverse(function(e){if(e.isDirectionalLight||e.isSpotLight){let n=e.target,i=t.getObjectByProperty("uuid",n);i!==void 0?e.target=i:e.target=new _e}})}},Iy={UVMapping:nc,CubeReflectionMapping:Li,CubeRefractionMapping:mr,EquirectangularReflectionMapping:eo,EquirectangularRefractionMapping:no,CubeUVReflectionMapping:Ns},X0={RepeatWrapping:Xn,ClampToEdgeWrapping:Un,MirroredRepeatWrapping:xa},q0={NearestFilter:Fe,NearestMipmapNearestFilter:gf,NearestMipmapLinearFilter:Fs,LinearFilter:ye,LinearMipmapNearestFilter:io,LinearMipmapLinearFilter:mn},Id=new WeakMap,Ru=class extends vn{constructor(t){super(t),this.isImageBitmapLoader=!0,typeof createImageBitmap>"u"&&Tt("ImageBitmapLoader: createImageBitmap() not supported."),typeof fetch>"u"&&Tt("ImageBitmapLoader: fetch() not supported."),this.options={premultiplyAlpha:"none"},this._abortController=new AbortController}setOptions(t){return this.options=t,this}load(t,e,n,i){t===void 0&&(t=""),this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let s=this,a=Ei.get(`image-bitmap:${t}`);if(a!==void 0){if(s.manager.itemStart(t),a.then){a.then(c=>{Id.has(a)===!0?(i&&i(Id.get(a)),s.manager.itemError(t),s.manager.itemEnd(t)):(e&&e(c),s.manager.itemEnd(t))});return}setTimeout(function(){e&&e(a),s.manager.itemEnd(t)},0);return}let o={};o.credentials=this.crossOrigin==="anonymous"?"same-origin":"include",o.headers=this.requestHeader,o.signal=typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal;let l=fetch(t,o).then(function(c){return c.blob()}).then(function(c){return createImageBitmap(c,Object.assign({},s.options,{colorSpaceConversion:"none"}))}).then(function(c){return Ei.add(`image-bitmap:${t}`,c),e&&e(c),s.manager.itemEnd(t),c}).catch(function(c){i&&i(c),Id.set(l,c),Ei.remove(`image-bitmap:${t}`),s.manager.itemError(t),s.manager.itemEnd(t)});Ei.add(`image-bitmap:${t}`,l),s.manager.itemStart(t)}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}},$h,Ya=class{static getContext(){return $h===void 0&&($h=new(window.AudioContext||window.webkitAudioContext)),$h}static setContext(t){$h=t}},Cu=class extends vn{constructor(t){super(t)}load(t,e,n,i){let s=this,a=new pi(this.manager);a.setResponseType("arraybuffer"),a.setPath(this.path),a.setRequestHeader(this.requestHeader),a.setWithCredentials(this.withCredentials),a.load(t,function(l){try{let c=l.slice(0),h=Ya.getContext(),f=t+"#decode";s.manager.itemStart(f),h.decodeAudioData(c,function(u){e(u),s.manager.itemEnd(f)}).catch(function(u){o(u),s.manager.itemEnd(f)})}catch(c){o(c)}},n,i);function o(l){i?i(l):kt(l),s.manager.itemError(t)}}},Y0=new Gt,Z0=new Gt,as=new Gt,Pu=class{constructor(){this.type="StereoCamera",this.aspect=1,this.eyeSep=.064,this.cameraL=new Ge,this.cameraL.layers.enable(1),this.cameraL.matrixAutoUpdate=!1,this.cameraR=new Ge,this.cameraR.layers.enable(2),this.cameraR.matrixAutoUpdate=!1,this._cache={focus:null,fov:null,aspect:null,near:null,far:null,zoom:null,eyeSep:null}}update(t){let e=this._cache;if(e.focus!==t.focus||e.fov!==t.fov||e.aspect!==t.aspect*this.aspect||e.near!==t.near||e.far!==t.far||e.zoom!==t.zoom||e.eyeSep!==this.eyeSep){e.focus=t.focus,e.fov=t.fov,e.aspect=t.aspect*this.aspect,e.near=t.near,e.far=t.far,e.zoom=t.zoom,e.eyeSep=this.eyeSep,as.copy(t.projectionMatrix);let i=e.eyeSep/2,s=i*e.near/e.focus,a=e.near*Math.tan(fs*e.fov*.5)/e.zoom,o,l;Z0.elements[12]=-i,Y0.elements[12]=i,o=-a*e.aspect+s,l=a*e.aspect+s,as.elements[0]=2*e.near/(l-o),as.elements[8]=(l+o)/(l-o),this.cameraL.projectionMatrix.copy(as),o=-a*e.aspect-s,l=a*e.aspect-s,as.elements[0]=2*e.near/(l-o),as.elements[8]=(l+o)/(l-o),this.cameraR.projectionMatrix.copy(as)}this.cameraL.matrix.copy(t.matrixWorld).multiply(Z0),this.cameraL.matrixWorldNeedsUpdate=!0,this.cameraR.matrix.copy(t.matrixWorld).multiply(Y0),this.cameraR.matrixWorldNeedsUpdate=!0}},fa=-90,da=1,Jl=class extends _e{constructor(t,e,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let i=new Ge(fa,da,t,e);i.layers=this.layers,this.add(i);let s=new Ge(fa,da,t,e);s.layers=this.layers,this.add(s);let a=new Ge(fa,da,t,e);a.layers=this.layers,this.add(a);let o=new Ge(fa,da,t,e);o.layers=this.layers,this.add(o);let l=new Ge(fa,da,t,e);l.layers=this.layers,this.add(l);let c=new Ge(fa,da,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[n,i,s,a,o,l]=e;for(let c of e)this.remove(c);if(t===Wn)n.up.set(0,1,0),n.lookAt(1,0,0),i.up.set(0,1,0),i.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Nr)n.up.set(0,-1,0),n.lookAt(-1,0,0),i.up.set(0,-1,0),i.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:i}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[s,a,o,l,c,h]=this.children,f=t.getRenderTarget(),u=t.getActiveCubeFace(),d=t.getActiveMipmapLevel(),p=t.xr.enabled;t.xr.enabled=!1;let v=n.texture.generateMipmaps;n.texture.generateMipmaps=!1;let g=!1;t.isWebGLRenderer===!0?g=t.state.buffers.depth.getReversed():g=t.reversedDepthBuffer,t.setRenderTarget(n,0,i),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,s),t.setRenderTarget(n,1,i),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(n,2,i),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(n,3,i),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(n,4,i),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),n.texture.generateMipmaps=v,t.setRenderTarget(n,5,i),g&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(f,u,d),t.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},Kl=class extends Ge{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t}},Is=class{constructor(){this._previousTime=0,this._currentTime=0,this._startTime=performance.now(),this._delta=0,this._elapsed=0,this._timescale=1,this._document=null,this._pageVisibilityHandler=null}connect(t){this._document=t,t.hidden!==void 0&&(this._pageVisibilityHandler=Ly.bind(this),t.addEventListener("visibilitychange",this._pageVisibilityHandler,!1))}disconnect(){this._pageVisibilityHandler!==null&&(this._document.removeEventListener("visibilitychange",this._pageVisibilityHandler),this._pageVisibilityHandler=null),this._document=null}getDelta(){return this._delta/1e3}getElapsed(){return this._elapsed/1e3}getTimescale(){return this._timescale}setTimescale(t){return this._timescale=t,this}reset(){return this._currentTime=performance.now()-this._startTime,this}dispose(){this.disconnect()}update(t){return this._pageVisibilityHandler!==null&&this._document.hidden===!0?this._delta=0:(this._previousTime=this._currentTime,this._currentTime=(t!==void 0?t:performance.now())-this._startTime,this._delta=(this._currentTime-this._previousTime)*this._timescale,this._elapsed+=this._delta),this}};function Ly(){this._document.hidden===!1&&this.reset()}var os=new I,Ld=new Ve,Dy=new I,ls=new I,cs=new I,Iu=class extends _e{constructor(){super(),this.type="AudioListener",this.context=Ya.getContext(),this.gain=this.context.createGain(),this.gain.connect(this.context.destination),this.filter=null,this.timeDelta=0,this._timer=new Is}getInput(){return this.gain}removeFilter(){return this.filter!==null&&(this.gain.disconnect(this.filter),this.filter.disconnect(this.context.destination),this.gain.connect(this.context.destination),this.filter=null),this}getFilter(){return this.filter}setFilter(t){return this.filter!==null?(this.gain.disconnect(this.filter),this.filter.disconnect(this.context.destination)):this.gain.disconnect(this.context.destination),this.filter=t,this.gain.connect(this.filter),this.filter.connect(this.context.destination),this}getMasterVolume(){return this.gain.gain.value}setMasterVolume(t){return this.gain.gain.setTargetAtTime(t,this.context.currentTime,.01),this}updateMatrixWorld(t){super.updateMatrixWorld(t),this._timer.update();let e=this.context.listener;if(this.timeDelta=this._timer.getDelta(),this.matrixWorld.decompose(os,Ld,Dy),ls.set(0,0,-1).applyQuaternion(Ld),cs.set(0,1,0).applyQuaternion(Ld),e.positionX){let n=this.context.currentTime+this.timeDelta;e.positionX.linearRampToValueAtTime(os.x,n),e.positionY.linearRampToValueAtTime(os.y,n),e.positionZ.linearRampToValueAtTime(os.z,n),e.forwardX.linearRampToValueAtTime(ls.x,n),e.forwardY.linearRampToValueAtTime(ls.y,n),e.forwardZ.linearRampToValueAtTime(ls.z,n),e.upX.linearRampToValueAtTime(cs.x,n),e.upY.linearRampToValueAtTime(cs.y,n),e.upZ.linearRampToValueAtTime(cs.z,n)}else e.setPosition(os.x,os.y,os.z),e.setOrientation(ls.x,ls.y,ls.z,cs.x,cs.y,cs.z)}},jl=class extends _e{constructor(t){super(),this.type="Audio",this.listener=t,this.context=t.context,this.gain=this.context.createGain(),this.gain.connect(t.getInput()),this.autoplay=!1,this.buffer=null,this.detune=0,this.loop=!1,this.loopStart=0,this.loopEnd=0,this.offset=0,this.duration=void 0,this.playbackRate=1,this.isPlaying=!1,this.hasPlaybackControl=!0,this.source=null,this.sourceType="empty",this._startedAt=0,this._progress=0,this._connected=!1,this.filters=[]}getOutput(){return this.gain}setNodeSource(t){return this.hasPlaybackControl=!1,this.sourceType="audioNode",this.source=t,this.connect(),this}setMediaElementSource(t){return this.hasPlaybackControl=!1,this.sourceType="mediaNode",this.source=this.context.createMediaElementSource(t),this.connect(),this}setMediaStreamSource(t){return this.hasPlaybackControl=!1,this.sourceType="mediaStreamNode",this.source=this.context.createMediaStreamSource(t),this.connect(),this}setBuffer(t){return this.buffer=t,this.sourceType="buffer",this.autoplay&&this.play(),this}play(t=0){if(this.isPlaying===!0){Tt("Audio: Audio is already playing.");return}if(this.hasPlaybackControl===!1){Tt("Audio: this Audio has no playback control.");return}this._startedAt=this.context.currentTime+t;let e=this.context.createBufferSource();return e.buffer=this.buffer,e.loop=this.loop,e.loopStart=this.loopStart,e.loopEnd=this.loopEnd,e.onended=this.onEnded.bind(this),e.start(this._startedAt,this._progress+this.offset,this.duration),this.isPlaying=!0,this.source=e,this.setDetune(this.detune),this.setPlaybackRate(this.playbackRate),this.connect()}pause(){if(this.hasPlaybackControl===!1){Tt("Audio: this Audio has no playback control.");return}return this.isPlaying===!0&&(this._progress+=Math.max(this.context.currentTime-this._startedAt,0)*this.playbackRate,this.loop===!0&&(this._progress=this._progress%(this.duration||this.buffer.duration)),this.source.stop(),this.source.onended=null,this.isPlaying=!1),this}stop(t=0){if(this.hasPlaybackControl===!1){Tt("Audio: this Audio has no playback control.");return}return this._progress=0,this.source!==null&&(this.source.stop(this.context.currentTime+t),this.source.onended=null),this.isPlaying=!1,this}connect(){if(this.filters.length>0){this.source.connect(this.filters[0]);for(let t=1,e=this.filters.length;t<e;t++)this.filters[t-1].connect(this.filters[t]);this.filters[this.filters.length-1].connect(this.getOutput())}else this.source.connect(this.getOutput());return this._connected=!0,this}disconnect(){if(this._connected!==!1){if(this.filters.length>0){this.source.disconnect(this.filters[0]);for(let t=1,e=this.filters.length;t<e;t++)this.filters[t-1].disconnect(this.filters[t]);this.filters[this.filters.length-1].disconnect(this.getOutput())}else this.source.disconnect(this.getOutput());return this._connected=!1,this}}getFilters(){return this.filters}setFilters(t){return t||(t=[]),this._connected===!0?(this.disconnect(),this.filters=t.slice(),this.connect()):this.filters=t.slice(),this}setDetune(t){return this.detune=t,this.isPlaying===!0&&this.source.detune!==void 0&&this.source.detune.setTargetAtTime(this.detune,this.context.currentTime,.01),this}getDetune(){return this.detune}getFilter(){return this.getFilters()[0]}setFilter(t){return this.setFilters(t?[t]:[])}setPlaybackRate(t){if(this.hasPlaybackControl===!1){Tt("Audio: this Audio has no playback control.");return}return this.playbackRate=t,this.isPlaying===!0&&this.source.playbackRate.setTargetAtTime(this.playbackRate,this.context.currentTime,.01),this}getPlaybackRate(){return this.playbackRate}onEnded(){this.isPlaying=!1,this._progress=0}getLoop(){return this.hasPlaybackControl===!1?(Tt("Audio: this Audio has no playback control."),!1):this.loop}setLoop(t){if(this.hasPlaybackControl===!1){Tt("Audio: this Audio has no playback control.");return}return this.loop=t,this.isPlaying===!0&&(this.source.loop=this.loop),this}setLoopStart(t){return this.loopStart=t,this}setLoopEnd(t){return this.loopEnd=t,this}getVolume(){return this.gain.gain.value}setVolume(t){return this.gain.gain.setTargetAtTime(t,this.context.currentTime,.01),this}copy(t,e){return super.copy(t,e),t.sourceType!=="buffer"?(Tt("Audio: Audio source type cannot be copied."),this):(this.autoplay=t.autoplay,this.buffer=t.buffer,this.detune=t.detune,this.loop=t.loop,this.loopStart=t.loopStart,this.loopEnd=t.loopEnd,this.offset=t.offset,this.duration=t.duration,this.playbackRate=t.playbackRate,this.hasPlaybackControl=t.hasPlaybackControl,this.sourceType=t.sourceType,this.filters=t.filters.slice(),this)}clone(t){return new this.constructor(this.listener).copy(this,t)}},hs=new I,$0=new Ve,Ny=new I,us=new I,Lu=class extends jl{constructor(t){super(t),this.panner=this.context.createPanner(),this.panner.panningModel="HRTF",this.panner.connect(this.gain)}connect(){return super.connect(),this.panner.connect(this.gain),this}disconnect(){return super.disconnect(),this.panner.disconnect(this.gain),this}getOutput(){return this.panner}getRefDistance(){return this.panner.refDistance}setRefDistance(t){return this.panner.refDistance=t,this}getRolloffFactor(){return this.panner.rolloffFactor}setRolloffFactor(t){return this.panner.rolloffFactor=t,this}getDistanceModel(){return this.panner.distanceModel}setDistanceModel(t){return this.panner.distanceModel=t,this}getMaxDistance(){return this.panner.maxDistance}setMaxDistance(t){return this.panner.maxDistance=t,this}setDirectionalCone(t,e,n){return this.panner.coneInnerAngle=t,this.panner.coneOuterAngle=e,this.panner.coneOuterGain=n,this}updateMatrixWorld(t){if(super.updateMatrixWorld(t),this.hasPlaybackControl===!0&&this.isPlaying===!1)return;this.matrixWorld.decompose(hs,$0,Ny),us.set(0,0,1).applyQuaternion($0);let e=this.panner;if(e.positionX){let n=this.context.currentTime+this.listener.timeDelta;e.positionX.linearRampToValueAtTime(hs.x,n),e.positionY.linearRampToValueAtTime(hs.y,n),e.positionZ.linearRampToValueAtTime(hs.z,n),e.orientationX.linearRampToValueAtTime(us.x,n),e.orientationY.linearRampToValueAtTime(us.y,n),e.orientationZ.linearRampToValueAtTime(us.z,n)}else e.setPosition(hs.x,hs.y,hs.z),e.setOrientation(us.x,us.y,us.z)}},Du=class{constructor(t,e=2048){this.analyser=t.context.createAnalyser(),this.analyser.fftSize=e,this.data=new Uint8Array(this.analyser.frequencyBinCount),t.getOutput().connect(this.analyser)}getFrequencyData(){return this.analyser.getByteFrequencyData(this.data),this.data}getAverageFrequency(){let t=0,e=this.getFrequencyData();for(let n=0;n<e.length;n++)t+=e[n];return t/e.length}},Ql=class{constructor(t,e,n){this.binding=t,this.valueSize=n;let i,s,a;switch(e){case"quaternion":i=this._slerp,s=this._slerpAdditive,a=this._setAdditiveIdentityQuaternion,this.buffer=new Float64Array(n*6),this._workIndex=5;break;case"string":case"bool":i=this._select,s=this._select,a=this._setAdditiveIdentityOther,this.buffer=new Array(n*5);break;default:i=this._lerp,s=this._lerpAdditive,a=this._setAdditiveIdentityNumeric,this.buffer=new Float64Array(n*5)}this._mixBufferRegion=i,this._mixBufferRegionAdditive=s,this._setIdentity=a,this._origIndex=3,this._addIndex=4,this.cumulativeWeight=0,this.cumulativeWeightAdditive=0,this.useCount=0,this.referenceCount=0}accumulate(t,e){let n=this.buffer,i=this.valueSize,s=t*i+i,a=this.cumulativeWeight;if(a===0){for(let o=0;o!==i;++o)n[s+o]=n[o];a=e}else{a+=e;let o=e/a;this._mixBufferRegion(n,s,0,o,i)}this.cumulativeWeight=a}accumulateAdditive(t){let e=this.buffer,n=this.valueSize,i=n*this._addIndex;this.cumulativeWeightAdditive===0&&this._setIdentity(),this._mixBufferRegionAdditive(e,i,0,t,n),this.cumulativeWeightAdditive+=t}apply(t){let e=this.valueSize,n=this.buffer,i=t*e+e,s=this.cumulativeWeight,a=this.cumulativeWeightAdditive,o=this.binding;if(this.cumulativeWeight=0,this.cumulativeWeightAdditive=0,s<1){let l=e*this._origIndex;this._mixBufferRegion(n,i,l,1-s,e)}a>0&&this._mixBufferRegionAdditive(n,i,this._addIndex*e,1,e);for(let l=e,c=e+e;l!==c;++l)if(n[l]!==n[l+e]){o.setValue(n,i);break}}saveOriginalState(){let t=this.binding,e=this.buffer,n=this.valueSize,i=n*this._origIndex;t.getValue(e,i);for(let s=n,a=i;s!==a;++s)e[s]=e[i+s%n];this._setIdentity(),this.cumulativeWeight=0,this.cumulativeWeightAdditive=0}restoreOriginalState(){let t=this.valueSize*3;this.binding.setValue(this.buffer,t)}_setAdditiveIdentityNumeric(){let t=this._addIndex*this.valueSize,e=t+this.valueSize;for(let n=t;n<e;n++)this.buffer[n]=0}_setAdditiveIdentityQuaternion(){this._setAdditiveIdentityNumeric(),this.buffer[this._addIndex*this.valueSize+3]=1}_setAdditiveIdentityOther(){let t=this._origIndex*this.valueSize,e=this._addIndex*this.valueSize;for(let n=0;n<this.valueSize;n++)this.buffer[e+n]=this.buffer[t+n]}_select(t,e,n,i,s){if(i>=.5)for(let a=0;a!==s;++a)t[e+a]=t[n+a]}_slerp(t,e,n,i){Ve.slerpFlat(t,e,t,e,t,n,i)}_slerpAdditive(t,e,n,i,s){let a=this._workIndex*s;Ve.multiplyQuaternionsFlat(t,a,t,e,t,n),Ve.slerpFlat(t,e,t,e,t,a,i)}_lerp(t,e,n,i,s){let a=1-i;for(let o=0;o!==s;++o){let l=e+o;t[l]=t[l]*a+t[n+o]*i}}_lerpAdditive(t,e,n,i,s){for(let a=0;a!==s;++a){let o=e+a;t[o]=t[o]+t[n+a]*i}}},Up="\\[\\]\\.:\\/",Fy=new RegExp("["+Up+"]","g"),Op="[^"+Up+"]",Uy="[^"+Up.replace("\\.","")+"]",Oy=/((?:WC+[\/:])*)/.source.replace("WC",Op),By=/(WCOD+)?/.source.replace("WCOD",Uy),zy=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Op),Hy=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Op),ky=new RegExp("^"+Oy+By+zy+Hy+"$"),Gy=["material","materials","bones","map"],qd=class{constructor(t,e,n){let i=n||be.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,i)}getValue(t,e){this.bind();let n=this._targetGroup.nCachedObjects_,i=this._bindings[n];i!==void 0&&i.getValue(t,e)}setValue(t,e){let n=this._bindings;for(let i=this._targetGroup.nCachedObjects_,s=n.length;i!==s;++i)n[i].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].unbind()}},be=class r{constructor(t,e,n){this.path=e,this.parsedPath=n||r.parseTrackName(e),this.node=r.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,n){return t&&t.isAnimationObjectGroup?new r.Composite(t,e,n):new r(t,e,n)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(Fy,"")}static parseTrackName(t){let e=ky.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let n={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},i=n.nodeName&&n.nodeName.lastIndexOf(".");if(i!==void 0&&i!==-1){let s=n.nodeName.substring(i+1);Gy.indexOf(s)!==-1&&(n.nodeName=n.nodeName.substring(0,i),n.objectName=s)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return n}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let n=t.skeleton.getBoneByName(e);if(n!==void 0)return n}if(t.children){let n=function(s){for(let a=0;a<s.length;a++){let o=s[a];if(o.name===e||o.uuid===e)return o;let l=n(o.children);if(l)return l}return null},i=n(t.children);if(i)return i}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)t[e++]=n[i]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,n=e.objectName,i=e.propertyName,s=e.propertyIndex;if(t||(t=r.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Tt("PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let c=e.objectIndex;switch(n){case"materials":if(!t.material){kt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){kt("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){kt("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){kt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){kt("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[n]===void 0){kt("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[n]}if(c!==void 0){if(t[c]===void 0){kt("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[i];if(a===void 0){let c=e.nodeName;kt("PropertyBinding: Trying to update property for track: "+c+"."+i+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(s!==void 0){if(i==="morphTargetInfluences"){if(!t.geometry){kt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){kt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[s]!==void 0&&(s=t.morphTargetDictionary[s])}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=s}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=i;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};be.Composite=qd;be.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};be.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};be.prototype.GetterByBindingType=[be.prototype._getValue_direct,be.prototype._getValue_array,be.prototype._getValue_arrayElement,be.prototype._getValue_toArray];be.prototype.SetterByBindingTypeAndVersioning=[[be.prototype._setValue_direct,be.prototype._setValue_direct_setNeedsUpdate,be.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[be.prototype._setValue_array,be.prototype._setValue_array_setNeedsUpdate,be.prototype._setValue_array_setMatrixWorldNeedsUpdate],[be.prototype._setValue_arrayElement,be.prototype._setValue_arrayElement_setNeedsUpdate,be.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[be.prototype._setValue_fromArray,be.prototype._setValue_fromArray_setNeedsUpdate,be.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Nu=class{constructor(){this.isAnimationObjectGroup=!0,this.uuid=Qn(),this._objects=Array.prototype.slice.call(arguments),this.nCachedObjects_=0;let t={};this._indicesByUUID=t;for(let n=0,i=arguments.length;n!==i;++n)t[arguments[n].uuid]=n;this._paths=[],this._parsedPaths=[],this._bindings=[],this._bindingsIndicesByPath={};let e=this;this.stats={objects:{get total(){return e._objects.length},get inUse(){return this.total-e.nCachedObjects_}},get bindingsPerObject(){return e._bindings.length}}}add(){let t=this._objects,e=this._indicesByUUID,n=this._paths,i=this._parsedPaths,s=this._bindings,a=s.length,o,l=t.length,c=this.nCachedObjects_;for(let h=0,f=arguments.length;h!==f;++h){let u=arguments[h],d=u.uuid,p=e[d];if(p===void 0){p=l++,e[d]=p,t.push(u);for(let v=0,g=a;v!==g;++v)s[v].push(new be(u,n[v],i[v]))}else if(p<c){o=t[p];let v=--c,g=t[v];e[g.uuid]=p,t[p]=g,e[d]=v,t[v]=u;for(let m=0,E=a;m!==E;++m){let x=s[m],_=x[v],y=x[p];x[p]=_,y===void 0&&(y=new be(u,n[m],i[m])),x[v]=y}}else t[p]!==o&&kt("AnimationObjectGroup: Different objects with the same UUID detected. Clean the caches or recreate your infrastructure when reloading scenes.")}this.nCachedObjects_=c}remove(){let t=this._objects,e=this._indicesByUUID,n=this._bindings,i=n.length,s=this.nCachedObjects_;for(let a=0,o=arguments.length;a!==o;++a){let l=arguments[a],c=l.uuid,h=e[c];if(h!==void 0&&h>=s){let f=s++,u=t[f];e[u.uuid]=h,t[h]=u,e[c]=f,t[f]=l;for(let d=0,p=i;d!==p;++d){let v=n[d],g=v[f],m=v[h];v[h]=g,v[f]=m}}}this.nCachedObjects_=s}uncache(){let t=this._objects,e=this._indicesByUUID,n=this._bindings,i=n.length,s=this.nCachedObjects_,a=t.length;for(let o=0,l=arguments.length;o!==l;++o){let c=arguments[o],h=c.uuid,f=e[h];if(f!==void 0)if(delete e[h],f<s){let u=--s,d=t[u],p=--a,v=t[p];f!==u&&(e[d.uuid]=f),t[f]=d,u!==p&&(e[v.uuid]=u),t[u]=v,t.pop();for(let g=0,m=i;g!==m;++g){let E=n[g],x=E[u],_=E[p];E[f]=x,E[u]=_,E.pop()}}else{let u=--a,d=t[u];f!==u&&(e[d.uuid]=f),t[f]=d,t.pop();for(let p=0,v=i;p!==v;++p){let g=n[p];g[f]=g[u],g.pop()}}}this.nCachedObjects_=s}subscribe_(t,e){let n=this._bindingsIndicesByPath,i=n[t],s=this._bindings;if(i!==void 0)return s[i];let a=this._paths,o=this._parsedPaths,l=this._objects,c=l.length,h=this.nCachedObjects_,f=new Array(c);i=s.length,n[t]=i,a.push(t),o.push(e),s.push(f);for(let u=h,d=l.length;u!==d;++u){let p=l[u];f[u]=new be(p,t,e)}return f}unsubscribe_(t){let e=this._bindingsIndicesByPath,n=e[t];if(n!==void 0){let i=this._paths,s=this._parsedPaths,a=this._bindings,o=a.length-1,l=a[o],c=i[o];e[c]=n,a[n]=l,a.pop(),s[n]=s[o],s.pop(),i[n]=i[o],i.pop()}}},tc=class{constructor(t,e,n=null,i=e.blendMode){this._mixer=t,this._clip=e,this._localRoot=n,this.blendMode=i;let s=e.tracks,a=s.length,o=new Array(a),l={endingStart:Lr,endingEnd:Lr};for(let c=0;c!==a;++c){let h=s[c].createInterpolant(null);o[c]=h,h.settings=l}this._interpolantSettings=l,this._interpolants=o,this._propertyBindings=new Array(a),this._cacheIndex=null,this._byClipCacheIndex=null,this._timeScaleInterpolant=null,this._restoreTimeScale=null,this._weightInterpolant=null,this.loop=yp,this._loopCount=-1,this._startTime=null,this.time=0,this.timeScale=1,this._effectiveTimeScale=1,this.weight=1,this._effectiveWeight=1,this.repetitions=1/0,this.paused=!1,this.enabled=!0,this.clampWhenFinished=!1,this.zeroSlopeAtStart=!0,this.zeroSlopeAtEnd=!0}play(){return this._mixer._activateAction(this),this}stop(){return this._mixer._deactivateAction(this),this.reset()}reset(){return this.paused=!1,this.enabled=!0,this.time=0,this._loopCount=-1,this._startTime=null,this.stopFading().stopWarping()}isRunning(){return this.enabled&&!this.paused&&this.timeScale!==0&&this._startTime===null&&this._mixer._isActiveAction(this)}isScheduled(){return this._mixer._isActiveAction(this)}startAt(t){return this._startTime=t,this}setLoop(t,e){return this.loop=t,this.repetitions=e,this}setEffectiveWeight(t){return this.weight=t,this._effectiveWeight=this.enabled?t:0,this.stopFading()}getEffectiveWeight(){return this._effectiveWeight}fadeIn(t){return this._scheduleFading(t,0,1)}fadeOut(t){return this._scheduleFading(t,1,0)}crossFadeFrom(t,e,n=!1){if(t.fadeOut(e),this.fadeIn(e),n===!0){let i=this._clip.duration,s=t._clip.duration,a=s/i,o=i/s;t._restoreTimeScale=t.timeScale,this._restoreTimeScale=this.timeScale,t.warp(1,a,e),this.warp(o,1,e)}return this}crossFadeTo(t,e,n=!1){return t.crossFadeFrom(this,e,n)}stopFading(){let t=this._weightInterpolant;return t!==null&&(this._weightInterpolant=null,this._mixer._takeBackControlInterpolant(t)),this}setEffectiveTimeScale(t){return this.timeScale=t,this._effectiveTimeScale=this.paused?0:t,this.stopWarping()}getEffectiveTimeScale(){return this._effectiveTimeScale}setDuration(t){return this.timeScale=this._clip.duration/t,this.stopWarping()}syncWith(t){return this.time=t.time,this.timeScale=t.timeScale,this.stopWarping()}halt(t){return this.warp(this._effectiveTimeScale,0,t)}warp(t,e,n){let i=this._mixer,s=i.time,a=this.timeScale,o=this._timeScaleInterpolant;o===null&&(o=i._lendControlInterpolant(),this._timeScaleInterpolant=o);let l=o.parameterPositions,c=o.sampleValues;return l[0]=s,l[1]=s+n,c[0]=t/a,c[1]=e/a,this}stopWarping(){let t=this._timeScaleInterpolant;return t!==null&&(this._timeScaleInterpolant=null,this._mixer._takeBackControlInterpolant(t)),this._restoreTimeScale=null,this}getMixer(){return this._mixer}getClip(){return this._clip}getRoot(){return this._localRoot||this._mixer._root}_update(t,e,n,i){if(!this.enabled){this._updateWeight(t);return}let s=this._startTime;if(s!==null){let l=(t-s)*n;l<0||n===0?e=0:(this._startTime=null,e=n*l)}e*=this._updateTimeScale(t);let a=this._updateTime(e),o=this._updateWeight(t);if(o>0){let l=this._interpolants,c=this._propertyBindings;switch(this.blendMode){case bf:for(let h=0,f=l.length;h!==f;++h)l[h].evaluate(a),c[h].accumulateAdditive(o);break;case zc:default:for(let h=0,f=l.length;h!==f;++h)l[h].evaluate(a),c[h].accumulate(i,o)}}}_updateWeight(t){let e=0;if(this.enabled){e=this.weight;let n=this._weightInterpolant;if(n!==null){let i=n.evaluate(t)[0];e*=i,t>n.parameterPositions[1]&&(this.stopFading(),i===0&&(this.enabled=!1))}}return this._effectiveWeight=e,e}_updateTimeScale(t){let e=0;if(!this.paused){e=this.timeScale;let n=this._timeScaleInterpolant;if(n!==null){let i=n.evaluate(t)[0];e*=i,t>n.parameterPositions[1]&&(e===0?this.paused=!0:(this._restoreTimeScale!==null&&(e=this._restoreTimeScale),this.timeScale=e),this.stopWarping())}}return this._effectiveTimeScale=e,e}_updateTime(t){let e=this._clip.duration,n=this.loop,i=this.time+t,s=this._loopCount,a=n===Mp;if(t===0)return s===-1?i:a&&(s&1)===1?e-i:i;if(n===vp){s===-1&&(this._loopCount=0,this._setEndings(!0,!0,!1));t:{if(i>=e)i=e;else if(i<0)i=0;else{this.time=i;break t}this.clampWhenFinished?this.paused=!0:this.enabled=!1,this.time=i,this._mixer.dispatchEvent({type:"finished",action:this,direction:t<0?-1:1})}}else{if(s===-1&&(t>=0?(s=0,this._setEndings(!0,this.repetitions===0,a)):this._setEndings(this.repetitions===0,!0,a)),i>=e||i<0){let o=Math.floor(i/e);i-=e*o,s+=Math.abs(o);let l=this.repetitions-s;if(l<=0)this.clampWhenFinished?this.paused=!0:this.enabled=!1,i=t>0?e:0,this.time=i,this._mixer.dispatchEvent({type:"finished",action:this,direction:t>0?1:-1});else{if(l===1){let c=t<0;this._setEndings(c,!c,a)}else this._setEndings(!1,!1,a);this._loopCount=s,this.time=i,this._mixer.dispatchEvent({type:"loop",action:this,loopDelta:o})}}else this._loopCount=s,this.time=i;if(a&&(s&1)===1)return e-i}return i}_setEndings(t,e,n){let i=this._interpolantSettings;n?(i.endingStart=Dr,i.endingEnd=Dr):(t?i.endingStart=this.zeroSlopeAtStart?Dr:Lr:i.endingStart=ya,e?i.endingEnd=this.zeroSlopeAtEnd?Dr:Lr:i.endingEnd=ya)}_scheduleFading(t,e,n){let i=this._mixer,s=i.time,a=this._weightInterpolant;a===null&&(a=i._lendControlInterpolant(),this._weightInterpolant=a);let o=a.parameterPositions,l=a.sampleValues;return o[0]=s,l[0]=e,o[1]=s+t,l[1]=n,this}},Vy=new Float32Array(1),Fu=class extends qn{constructor(t){super(),this._root=t,this._initMemoryManager(),this._accuIndex=0,this.time=0,this.timeScale=1,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}_bindAction(t,e){let n=t._localRoot||this._root,i=t._clip.tracks,s=i.length,a=t._propertyBindings,o=t._interpolants,l=n.uuid,c=this._bindingsByRootAndName,h=c[l];h===void 0&&(h={},c[l]=h);for(let f=0;f!==s;++f){let u=i[f],d=u.name,p=h[d];if(p!==void 0)++p.referenceCount,a[f]=p;else{if(p=a[f],p!==void 0){p._cacheIndex===null&&(++p.referenceCount,this._addInactiveBinding(p,l,d));continue}let v=e&&e._propertyBindings[f].binding.parsedPath;p=new Ql(be.create(n,d,v),u.ValueTypeName,u.getValueSize()),++p.referenceCount,this._addInactiveBinding(p,l,d),a[f]=p}o[f].resultBuffer=p.buffer}}_activateAction(t){if(!this._isActiveAction(t)){if(t._cacheIndex===null){let n=(t._localRoot||this._root).uuid,i=t._clip.uuid,s=this._actionsByClip[i];this._bindAction(t,s&&s.knownActions[0]),this._addInactiveAction(t,i,n)}let e=t._propertyBindings;for(let n=0,i=e.length;n!==i;++n){let s=e[n];s.useCount++===0&&(this._lendBinding(s),s.saveOriginalState())}this._lendAction(t)}}_deactivateAction(t){if(this._isActiveAction(t)){let e=t._propertyBindings;for(let n=0,i=e.length;n!==i;++n){let s=e[n];--s.useCount===0&&(s.restoreOriginalState(),this._takeBackBinding(s))}this._takeBackAction(t)}}_initMemoryManager(){this._actions=[],this._nActiveActions=0,this._actionsByClip={},this._bindings=[],this._nActiveBindings=0,this._bindingsByRootAndName={},this._controlInterpolants=[],this._nActiveControlInterpolants=0;let t=this;this.stats={actions:{get total(){return t._actions.length},get inUse(){return t._nActiveActions}},bindings:{get total(){return t._bindings.length},get inUse(){return t._nActiveBindings}},controlInterpolants:{get total(){return t._controlInterpolants.length},get inUse(){return t._nActiveControlInterpolants}}}}_isActiveAction(t){let e=t._cacheIndex;return e!==null&&e<this._nActiveActions}_addInactiveAction(t,e,n){let i=this._actions,s=this._actionsByClip,a=s[e];if(a===void 0)a={knownActions:[t],actionByRoot:{}},t._byClipCacheIndex=0,s[e]=a;else{let o=a.knownActions;t._byClipCacheIndex=o.length,o.push(t)}t._cacheIndex=i.length,i.push(t),a.actionByRoot[n]=t}_removeInactiveAction(t){let e=this._actions,n=e[e.length-1],i=t._cacheIndex;n._cacheIndex=i,e[i]=n,e.pop(),t._cacheIndex=null;let s=t._clip.uuid,a=this._actionsByClip,o=a[s],l=o.knownActions,c=l[l.length-1],h=t._byClipCacheIndex;c._byClipCacheIndex=h,l[h]=c,l.pop(),t._byClipCacheIndex=null;let f=o.actionByRoot,u=(t._localRoot||this._root).uuid;delete f[u],l.length===0&&delete a[s],this._removeInactiveBindingsForAction(t)}_removeInactiveBindingsForAction(t){let e=t._propertyBindings;for(let n=0,i=e.length;n!==i;++n){let s=e[n];--s.referenceCount===0&&this._removeInactiveBinding(s)}}_lendAction(t){let e=this._actions,n=t._cacheIndex,i=this._nActiveActions++,s=e[i];t._cacheIndex=i,e[i]=t,s._cacheIndex=n,e[n]=s}_takeBackAction(t){let e=this._actions,n=t._cacheIndex,i=--this._nActiveActions,s=e[i];t._cacheIndex=i,e[i]=t,s._cacheIndex=n,e[n]=s}_addInactiveBinding(t,e,n){let i=this._bindingsByRootAndName,s=this._bindings,a=i[e];a===void 0&&(a={},i[e]=a),a[n]=t,t._cacheIndex=s.length,s.push(t)}_removeInactiveBinding(t){let e=this._bindings,n=t.binding,i=n.rootNode.uuid,s=n.path,a=this._bindingsByRootAndName,o=a[i],l=e[e.length-1],c=t._cacheIndex;l._cacheIndex=c,e[c]=l,e.pop(),delete o[s],Object.keys(o).length===0&&delete a[i]}_lendBinding(t){let e=this._bindings,n=t._cacheIndex,i=this._nActiveBindings++,s=e[i];t._cacheIndex=i,e[i]=t,s._cacheIndex=n,e[n]=s}_takeBackBinding(t){let e=this._bindings,n=t._cacheIndex,i=--this._nActiveBindings,s=e[i];t._cacheIndex=i,e[i]=t,s._cacheIndex=n,e[n]=s}_lendControlInterpolant(){let t=this._controlInterpolants,e=this._nActiveControlInterpolants++,n=t[e];return n===void 0&&(n=new ka(new Float32Array(2),new Float32Array(2),1,Vy),n.__cacheIndex=e,t[e]=n),n}_takeBackControlInterpolant(t){let e=this._controlInterpolants,n=t.__cacheIndex,i=--this._nActiveControlInterpolants,s=e[i];t.__cacheIndex=i,e[i]=t,s.__cacheIndex=n,e[n]=s}clipAction(t,e,n){let i=e||this._root,s=i.uuid,a=typeof t=="string"?kr.findByName(i,t):t,o=a!==null?a.uuid:t,l=this._actionsByClip[o],c=null;if(n===void 0&&(a!==null?n=a.blendMode:n=zc),l!==void 0){let f=l.actionByRoot[s];if(f!==void 0&&f.blendMode===n)return f;c=l.knownActions[0],a===null&&(a=c._clip)}if(a===null)return null;let h=new tc(this,a,e,n);return this._bindAction(h,c),this._addInactiveAction(h,o,s),h}existingAction(t,e){let n=e||this._root,i=n.uuid,s=typeof t=="string"?kr.findByName(n,t):t,a=s?s.uuid:t,o=this._actionsByClip[a];return o!==void 0&&o.actionByRoot[i]||null}stopAllAction(){let t=this._actions,e=this._nActiveActions;for(let n=e-1;n>=0;--n)t[n].stop();return this}update(t){t*=this.timeScale;let e=this._actions,n=this._nActiveActions,i=this.time+=t,s=Math.sign(t),a=this._accuIndex^=1;for(let c=0;c!==n;++c)e[c]._update(i,t,s,a);let o=this._bindings,l=this._nActiveBindings;for(let c=0;c!==l;++c)o[c].apply(a);return this}setTime(t){this.time=0;for(let e=0;e<this._actions.length;e++)this._actions[e].time=0;return this.update(t)}getRoot(){return this._root}uncacheClip(t){let e=this._actions,n=t.uuid,i=this._actionsByClip,s=i[n];if(s!==void 0){let a=s.knownActions;for(let o=0,l=a.length;o!==l;++o){let c=a[o];this._deactivateAction(c);let h=c._cacheIndex,f=e[e.length-1];c._cacheIndex=null,c._byClipCacheIndex=null,f._cacheIndex=h,e[h]=f,e.pop(),this._removeInactiveBindingsForAction(c)}delete i[n]}}uncacheRoot(t){let e=t.uuid,n=this._actionsByClip;for(let a in n){let o=n[a].actionByRoot,l=o[e];l!==void 0&&(this._deactivateAction(l),this._removeInactiveAction(l))}let i=this._bindingsByRootAndName,s=i[e];if(s!==void 0)for(let a in s){let o=s[a];o.restoreOriginalState(),this._removeInactiveBinding(o)}}uncacheAction(t,e){let n=this.existingAction(t,e);n!==null&&(this._deactivateAction(n),this._removeInactiveAction(n))}},Uu=class extends Ea{constructor(t=1,e=1,n=1,i={}){super(t,e,i),this.isRenderTarget3D=!0,this.depth=n;for(let s=0;s<this.textures.length;s++){let a=new ms(null,t,e,n);a.isRenderTargetTexture=!0,a.renderTarget=this,this.textures[s]=a}this._setTextureOptions(i)}},Ou=class r{constructor(t){this.value=t}clone(){return new r(this.value.clone===void 0?this.value:this.value.clone())}},Wy=0,Bu=class extends qn{constructor(){super(),this.isUniformsGroup=!0,Object.defineProperty(this,"id",{value:Wy++}),this.name="",this.usage=Gc,this.uniforms=[]}add(t){return this.uniforms.push(t),this}remove(t){let e=this.uniforms.indexOf(t);return e!==-1&&this.uniforms.splice(e,1),this}setName(t){return this.name=t,this}setUsage(t){return this.usage=t,this}dispose(){this.dispatchEvent({type:"dispose"})}copy(t){this.name=t.name,this.usage=t.usage;let e=t.uniforms;this.uniforms.length=0;for(let n=0,i=e.length;n<i;n++){let s=Array.isArray(e[n])?e[n]:[e[n]];for(let a=0;a<s.length;a++)this.uniforms.push(s[a].clone())}return this}clone(){return new this.constructor().copy(this)}},zu=class extends vs{constructor(t,e,n=1){super(t,e),this.isInstancedInterleavedBuffer=!0,this.meshPerAttribute=n}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}clone(t){let e=super.clone(t);return e.meshPerAttribute=this.meshPerAttribute,e}toJSON(t){let e=super.toJSON(t);return e.isInstancedInterleavedBuffer=!0,e.meshPerAttribute=this.meshPerAttribute,e}},Hu=class{constructor(t,e,n,i,s,a=!1){this.isGLBufferAttribute=!0,this.name="",this.buffer=t,this.type=e,this.itemSize=n,this.elementSize=i,this.count=s,this.normalized=a,this.version=0}set needsUpdate(t){t===!0&&this.version++}setBuffer(t){return this.buffer=t,this}setType(t,e){return this.type=t,this.elementSize=e,this}setItemSize(t){return this.itemSize=t,this}setCount(t){return this.count=t,this}},J0=new Gt,ku=class{constructor(t,e,n=0,i=1/0){this.ray=new hr(t,e),this.near=n,this.far=i,this.camera=null,this.layers=new gs,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(t,e){this.ray.set(t,e)}setFromCamera(t,e){e.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(t.x,t.y,.5).unproject(e).sub(this.ray.origin).normalize(),this.camera=e):e.isOrthographicCamera?(this.ray.origin.set(t.x,t.y,e.projectionMatrix.elements[14]).unproject(e),this.ray.direction.set(0,0,-1).transformDirection(e.matrixWorld),this.camera=e):kt("Raycaster: Unsupported camera type: "+e.type)}setFromXRController(t){return J0.identity().extractRotation(t.matrixWorld),this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(J0),this}intersectObject(t,e=!0,n=[]){return Yd(t,this,n,e),n.sort(K0),n}intersectObjects(t,e=!0,n=[]){for(let i=0,s=t.length;i<s;i++)Yd(t[i],this,n,e);return n.sort(K0),n}};function K0(r,t){return r.distance-t.distance}function Yd(r,t,e,n){let i=!0;if(r.layers.test(t.layers)&&r.raycast(t,e)===!1&&(i=!1),i===!0&&n===!0){let s=r.children;for(let a=0,o=s.length;a<o;a++)Yd(s[a],t,e,!0)}}var Gu=class{constructor(t=!0){this.autoStart=t,this.startTime=0,this.oldTime=0,this.elapsedTime=0,this.running=!1,Tt("Clock: This module has been deprecated. Please use THREE.Timer instead.")}start(){this.startTime=performance.now(),this.oldTime=this.startTime,this.elapsedTime=0,this.running=!0}stop(){this.getElapsedTime(),this.running=!1,this.autoStart=!1}getElapsedTime(){return this.getDelta(),this.elapsedTime}getDelta(){let t=0;if(this.autoStart&&!this.running)return this.start(),0;if(this.running){let e=performance.now();t=(e-this.oldTime)/1e3,this.oldTime=e,this.elapsedTime+=t}return t}},Vu=class{constructor(t=1,e=0,n=0){this.radius=t,this.phi=e,this.theta=n}set(t,e,n){return this.radius=t,this.phi=e,this.theta=n,this}copy(t){return this.radius=t.radius,this.phi=t.phi,this.theta=t.theta,this}makeSafe(){return this.phi=Jt(this.phi,1e-6,Math.PI-1e-6),this}setFromVector3(t){return this.setFromCartesianCoords(t.x,t.y,t.z)}setFromCartesianCoords(t,e,n){return this.radius=Math.sqrt(t*t+e*e+n*n),this.radius===0?(this.theta=0,this.phi=0):(this.theta=Math.atan2(t,n),this.phi=Math.acos(Jt(e/this.radius,-1,1))),this}clone(){return new this.constructor().copy(this)}},Wu=class{constructor(t=1,e=0,n=0){this.radius=t,this.theta=e,this.y=n}set(t,e,n){return this.radius=t,this.theta=e,this.y=n,this}copy(t){return this.radius=t.radius,this.theta=t.theta,this.y=t.y,this}setFromVector3(t){return this.setFromCartesianCoords(t.x,t.y,t.z)}setFromCartesianCoords(t,e,n){return this.radius=Math.sqrt(t*t+n*n),this.theta=Math.atan2(t,n),this.y=e,this}clone(){return new this.constructor().copy(this)}},Gp=class Gp{constructor(t,e,n,i){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,n,i)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let n=0;n<4;n++)this.elements[n]=t[n+e];return this}set(t,e,n,i){let s=this.elements;return s[0]=t,s[2]=e,s[1]=n,s[3]=i,this}};Gp.prototype.isMatrix2=!0;var Xu=Gp,j0=new it,ec=class{constructor(t=new it(1/0,1/0),e=new it(-1/0,-1/0)){this.isBox2=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=j0.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=1/0,this.max.x=this.max.y=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y}getCenter(t){return this.isEmpty()?t.set(0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,j0).distanceTo(t)}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}},Q0=new I,Jh=new I,pa=new I,ma=new I,Dd=new I,Xy=new I,qy=new I,qu=class{constructor(t=new I,e=new I){this.start=t,this.end=e}set(t,e){return this.start.copy(t),this.end.copy(e),this}copy(t){return this.start.copy(t.start),this.end.copy(t.end),this}getCenter(t){return t.addVectors(this.start,this.end).multiplyScalar(.5)}delta(t){return t.subVectors(this.end,this.start)}distanceSq(){return this.start.distanceToSquared(this.end)}distance(){return this.start.distanceTo(this.end)}at(t,e){return this.delta(e).multiplyScalar(t).add(this.start)}closestPointToPointParameter(t,e){Q0.subVectors(t,this.start),Jh.subVectors(this.end,this.start);let n=Jh.dot(Jh);if(n===0)return 0;let s=Jh.dot(Q0)/n;return e&&(s=Jt(s,0,1)),s}closestPointToPoint(t,e,n){let i=this.closestPointToPointParameter(t,e);return this.delta(n).multiplyScalar(i).add(this.start)}distanceSqToLine3(t,e=Xy,n=qy){let i=10000000000000001e-32,s,a,o=this.start,l=t.start,c=this.end,h=t.end;pa.subVectors(c,o),ma.subVectors(h,l),Dd.subVectors(o,l);let f=pa.dot(pa),u=ma.dot(ma),d=ma.dot(Dd);if(f<=i&&u<=i)return e.copy(o),n.copy(l),e.sub(n),e.dot(e);if(f<=i)s=0,a=d/u,a=Jt(a,0,1);else{let p=pa.dot(Dd);if(u<=i)a=0,s=Jt(-p/f,0,1);else{let v=pa.dot(ma),g=f*u-v*v;g!==0?s=Jt((v*d-p*u)/g,0,1):s=0,a=(v*s+d)/u,a<0?(a=0,s=Jt(-p/f,0,1)):a>1&&(a=1,s=Jt((v-p)/f,0,1))}}return e.copy(o).addScaledVector(pa,s),n.copy(l).addScaledVector(ma,a),e.distanceToSquared(n)}applyMatrix4(t){return this.start.applyMatrix4(t),this.end.applyMatrix4(t),this}equals(t){return t.start.equals(this.start)&&t.end.equals(this.end)}clone(){return new this.constructor().copy(this)}},tg=new I,Yu=class extends _e{constructor(t,e){super(),this.light=t,this.matrixAutoUpdate=!1,this.color=e,this.type="SpotLightHelper";let n=new Dt,i=[0,0,0,0,0,1,0,0,0,1,0,1,0,0,0,-1,0,1,0,0,0,0,1,1,0,0,0,0,-1,1];for(let a=0,o=1,l=32;a<l;a++,o++){let c=a/l*Math.PI*2,h=o/l*Math.PI*2;i.push(Math.cos(c),Math.sin(c),1,Math.cos(h),Math.sin(h),1)}n.setAttribute("position",new ht(i,3));let s=new dn({fog:!1,toneMapped:!1});this.cone=new ti(n,s),this.add(this.cone),this.update()}dispose(){super.dispose(),this.cone.geometry.dispose(),this.cone.material.dispose()}update(){this.light.updateWorldMatrix(!0,!1),this.light.target.updateWorldMatrix(!0,!1),this.parent?(this.parent.updateWorldMatrix(!0),this.matrix.copy(this.parent.matrixWorld).invert().multiply(this.light.matrixWorld)):this.matrix.copy(this.light.matrixWorld),this.matrixWorldNeedsUpdate=!0;let t=this.light.distance?this.light.distance:1e3,e=t*Math.tan(this.light.angle);this.cone.scale.set(e,e,t),tg.setFromMatrixPosition(this.light.target.matrixWorld),this.cone.lookAt(tg),this.color!==void 0?this.cone.material.color.set(this.color):this.cone.material.color.copy(this.light.color)}},Ir=new I,Kh=new Gt,Nd=new Gt,Zu=class extends ti{constructor(t){let e=p_(t),n=new Dt,i=[],s=[];for(let c=0;c<e.length;c++){let h=e[c];h.parent&&h.parent.isBone&&(i.push(0,0,0),i.push(0,0,0),s.push(0,0,0),s.push(0,0,0))}n.setAttribute("position",new ht(i,3)),n.setAttribute("color",new ht(s,3));let a=new dn({vertexColors:!0,depthTest:!1,depthWrite:!1,toneMapped:!1,transparent:!0});super(n,a),this.isSkeletonHelper=!0,this.type="SkeletonHelper",this.root=t,this.bones=e,this.matrix=t.matrixWorld,this.matrixAutoUpdate=!1;let o=new ct(255),l=new ct(65280);this.setColors(o,l)}updateMatrixWorld(t){let e=this.bones,n=this.geometry,i=n.getAttribute("position");Nd.copy(this.root.matrixWorld).invert();for(let s=0,a=0;s<e.length;s++){let o=e[s];o.parent&&o.parent.isBone&&(Kh.multiplyMatrices(Nd,o.matrixWorld),Ir.setFromMatrixPosition(Kh),i.setXYZ(a,Ir.x,Ir.y,Ir.z),Kh.multiplyMatrices(Nd,o.parent.matrixWorld),Ir.setFromMatrixPosition(Kh),i.setXYZ(a+1,Ir.x,Ir.y,Ir.z),a+=2)}n.getAttribute("position").needsUpdate=!0,super.updateMatrixWorld(t)}setColors(t,e){let i=this.geometry.getAttribute("color");for(let s=0;s<i.count;s+=2)i.setXYZ(s,t.r,t.g,t.b),i.setXYZ(s+1,e.r,e.g,e.b);return i.needsUpdate=!0,this}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}};function p_(r){let t=[];r.isBone===!0&&t.push(r);for(let e=0;e<r.children.length;e++)t.push(...p_(r.children[e]));return t}var $u=class extends ne{constructor(t,e,n){let i=new Wi(e,4,2),s=new On({wireframe:!0,fog:!1,toneMapped:!1});super(i,s),this.light=t,this.color=n,this.type="PointLightHelper",this.matrix=this.light.matrixWorld,this.matrixAutoUpdate=!1,this.update()}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}update(){this.matrixWorldNeedsUpdate=!0,this.light.updateWorldMatrix(!0,!1),this.color!==void 0?this.material.color.set(this.color):this.material.color.copy(this.light.color)}},Yy=new I,eg=new ct,ng=new ct,Ju=class extends _e{constructor(t,e,n){super(),this.light=t,this.matrix=t.matrixWorld,this.matrixAutoUpdate=!1,this.color=n,this.type="HemisphereLightHelper";let i=new Ba(e);i.rotateY(Math.PI*.5),this.material=new On({wireframe:!0,fog:!1,toneMapped:!1}),this.color===void 0&&(this.material.vertexColors=!0);let s=i.getAttribute("position"),a=new Float32Array(s.count*3);i.setAttribute("color",new ae(a,3)),this.add(new ne(i,this.material)),this.update()}dispose(){super.dispose(),this.children[0].geometry.dispose(),this.children[0].material.dispose()}update(){let t=this.children[0];if(this.color!==void 0)this.material.color.set(this.color);else{let e=t.geometry.getAttribute("color");eg.copy(this.light.color),ng.copy(this.light.groundColor);for(let n=0,i=e.count;n<i;n++){let s=n<i/2?eg:ng;e.setXYZ(n,s.r,s.g,s.b)}e.needsUpdate=!0}this.matrixWorldNeedsUpdate=!0,this.light.updateWorldMatrix(!0,!1),t.lookAt(Yy.setFromMatrixPosition(this.light.matrixWorld).negate())}},Ku=class extends ti{constructor(t=10,e=10,n=4473924,i=8947848){n=new ct(n),i=new ct(i);let s=e/2,a=t/e,o=t/2,l=[],c=[];for(let u=0,d=0,p=-o;u<=e;u++,p+=a){l.push(-o,0,p,o,0,p),l.push(p,0,-o,p,0,o);let v=u===s?n:i;v.toArray(c,d),d+=3,v.toArray(c,d),d+=3,v.toArray(c,d),d+=3,v.toArray(c,d),d+=3}let h=new Dt;h.setAttribute("position",new ht(l,3)),h.setAttribute("color",new ht(c,3));let f=new dn({vertexColors:!0,toneMapped:!1});super(h,f),this.type="GridHelper"}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},ju=class extends ti{constructor(t=10,e=16,n=8,i=64,s=4473924,a=8947848){s=new ct(s),a=new ct(a);let o=[],l=[];if(e>1)for(let f=0;f<e;f++){let u=f/e*(Math.PI*2),d=Math.sin(u)*t,p=Math.cos(u)*t;o.push(0,0,0),o.push(d,0,p);let v=f&1?s:a;l.push(v.r,v.g,v.b),l.push(v.r,v.g,v.b)}for(let f=0;f<n;f++){let u=f&1?s:a,d=t-t/n*f;for(let p=0;p<i;p++){let v=p/i*(Math.PI*2),g=Math.sin(v)*d,m=Math.cos(v)*d;o.push(g,0,m),l.push(u.r,u.g,u.b),v=(p+1)/i*(Math.PI*2),g=Math.sin(v)*d,m=Math.cos(v)*d,o.push(g,0,m),l.push(u.r,u.g,u.b)}}let c=new Dt;c.setAttribute("position",new ht(o,3)),c.setAttribute("color",new ht(l,3));let h=new dn({vertexColors:!0,toneMapped:!1});super(c,h),this.type="PolarGridHelper"}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},ig=new I,jh=new I,rg=new I,Qu=class extends _e{constructor(t,e,n){super(),this.light=t,this.matrix=t.matrixWorld,this.matrixAutoUpdate=!1,this.color=n,this.type="DirectionalLightHelper",e===void 0&&(e=1);let i=new Dt;i.setAttribute("position",new ht([-e,e,0,e,e,0,e,-e,0,-e,-e,0,-e,e,0],3));let s=new dn({fog:!1,toneMapped:!1});this.lightPlane=new Ri(i,s),this.add(this.lightPlane),i=new Dt,i.setAttribute("position",new ht([0,0,0,0,0,1],3)),this.targetLine=new Ri(i,s),this.add(this.targetLine),this.update()}dispose(){super.dispose(),this.lightPlane.geometry.dispose(),this.lightPlane.material.dispose(),this.targetLine.geometry.dispose(),this.targetLine.material.dispose()}update(){this.matrixWorldNeedsUpdate=!0,this.light.updateWorldMatrix(!0,!1),this.light.target.updateWorldMatrix(!0,!1),ig.setFromMatrixPosition(this.light.matrixWorld),jh.setFromMatrixPosition(this.light.target.matrixWorld),rg.subVectors(jh,ig),this.lightPlane.lookAt(jh),this.color!==void 0?(this.lightPlane.material.color.set(this.color),this.targetLine.material.color.set(this.color)):(this.lightPlane.material.color.copy(this.light.color),this.targetLine.material.color.copy(this.light.color)),this.targetLine.lookAt(jh),this.targetLine.scale.z=rg.length()}},Qh=new I,ke=new Cs,tf=class extends ti{constructor(t){let e=new Dt,n=new dn({color:16777215,vertexColors:!0,toneMapped:!1}),i=[],s=[],a={};o("n1","n2"),o("n2","n4"),o("n4","n3"),o("n3","n1"),o("f1","f2"),o("f2","f4"),o("f4","f3"),o("f3","f1"),o("n1","f1"),o("n2","f2"),o("n3","f3"),o("n4","f4"),o("p","n1"),o("p","n2"),o("p","n3"),o("p","n4"),o("u1","u2"),o("u2","u3"),o("u3","u1"),o("c","t"),o("p","c"),o("cn1","cn2"),o("cn3","cn4"),o("cf1","cf2"),o("cf3","cf4");function o(p,v){l(p),l(v)}function l(p){i.push(0,0,0),s.push(0,0,0),a[p]===void 0&&(a[p]=[]),a[p].push(i.length/3-1)}e.setAttribute("position",new ht(i,3)),e.setAttribute("color",new ht(s,3)),super(e,n),this.type="CameraHelper",this.camera=t,this.camera.updateProjectionMatrix&&this.camera.updateProjectionMatrix(),this.matrix=t.matrixWorld,this.matrixAutoUpdate=!1,this.pointMap=a,this.update();let c=new ct(16755200),h=new ct(16711680),f=new ct(43775),u=new ct(16777215),d=new ct(3355443);this.setColors(c,h,f,u,d)}setColors(t,e,n,i,s){let o=this.geometry.getAttribute("color");return o.setXYZ(0,t.r,t.g,t.b),o.setXYZ(1,t.r,t.g,t.b),o.setXYZ(2,t.r,t.g,t.b),o.setXYZ(3,t.r,t.g,t.b),o.setXYZ(4,t.r,t.g,t.b),o.setXYZ(5,t.r,t.g,t.b),o.setXYZ(6,t.r,t.g,t.b),o.setXYZ(7,t.r,t.g,t.b),o.setXYZ(8,t.r,t.g,t.b),o.setXYZ(9,t.r,t.g,t.b),o.setXYZ(10,t.r,t.g,t.b),o.setXYZ(11,t.r,t.g,t.b),o.setXYZ(12,t.r,t.g,t.b),o.setXYZ(13,t.r,t.g,t.b),o.setXYZ(14,t.r,t.g,t.b),o.setXYZ(15,t.r,t.g,t.b),o.setXYZ(16,t.r,t.g,t.b),o.setXYZ(17,t.r,t.g,t.b),o.setXYZ(18,t.r,t.g,t.b),o.setXYZ(19,t.r,t.g,t.b),o.setXYZ(20,t.r,t.g,t.b),o.setXYZ(21,t.r,t.g,t.b),o.setXYZ(22,t.r,t.g,t.b),o.setXYZ(23,t.r,t.g,t.b),o.setXYZ(24,e.r,e.g,e.b),o.setXYZ(25,e.r,e.g,e.b),o.setXYZ(26,e.r,e.g,e.b),o.setXYZ(27,e.r,e.g,e.b),o.setXYZ(28,e.r,e.g,e.b),o.setXYZ(29,e.r,e.g,e.b),o.setXYZ(30,e.r,e.g,e.b),o.setXYZ(31,e.r,e.g,e.b),o.setXYZ(32,n.r,n.g,n.b),o.setXYZ(33,n.r,n.g,n.b),o.setXYZ(34,n.r,n.g,n.b),o.setXYZ(35,n.r,n.g,n.b),o.setXYZ(36,n.r,n.g,n.b),o.setXYZ(37,n.r,n.g,n.b),o.setXYZ(38,i.r,i.g,i.b),o.setXYZ(39,i.r,i.g,i.b),o.setXYZ(40,s.r,s.g,s.b),o.setXYZ(41,s.r,s.g,s.b),o.setXYZ(42,s.r,s.g,s.b),o.setXYZ(43,s.r,s.g,s.b),o.setXYZ(44,s.r,s.g,s.b),o.setXYZ(45,s.r,s.g,s.b),o.setXYZ(46,s.r,s.g,s.b),o.setXYZ(47,s.r,s.g,s.b),o.setXYZ(48,s.r,s.g,s.b),o.setXYZ(49,s.r,s.g,s.b),o.needsUpdate=!0,this}update(){let t=this.geometry,e=this.pointMap,n=1,i=1,s,a;if(ke.projectionMatrixInverse.copy(this.camera.projectionMatrixInverse),this.camera.reversedDepth===!0)s=1,a=0;else if(this.camera.coordinateSystem===Wn)s=-1,a=1;else if(this.camera.coordinateSystem===Nr)s=0,a=1;else throw new Error("THREE.CameraHelper.update(): Invalid coordinate system: "+this.camera.coordinateSystem);Ze("c",e,t,ke,0,0,s),Ze("t",e,t,ke,0,0,a),Ze("n1",e,t,ke,-n,-i,s),Ze("n2",e,t,ke,n,-i,s),Ze("n3",e,t,ke,-n,i,s),Ze("n4",e,t,ke,n,i,s),Ze("f1",e,t,ke,-n,-i,a),Ze("f2",e,t,ke,n,-i,a),Ze("f3",e,t,ke,-n,i,a),Ze("f4",e,t,ke,n,i,a),Ze("u1",e,t,ke,n*.7,i*1.1,s),Ze("u2",e,t,ke,-n*.7,i*1.1,s),Ze("u3",e,t,ke,0,i*2,s),Ze("cf1",e,t,ke,-n,0,a),Ze("cf2",e,t,ke,n,0,a),Ze("cf3",e,t,ke,0,-i,a),Ze("cf4",e,t,ke,0,i,a),Ze("cn1",e,t,ke,-n,0,s),Ze("cn2",e,t,ke,n,0,s),Ze("cn3",e,t,ke,0,-i,s),Ze("cn4",e,t,ke,0,i,s),t.getAttribute("position").needsUpdate=!0}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}};function Ze(r,t,e,n,i,s,a){Qh.set(i,s,a).unproject(n);let o=t[r];if(o!==void 0){let l=e.getAttribute("position");for(let c=0,h=o.length;c<h;c++)l.setXYZ(o[c],Qh.x,Qh.y,Qh.z)}}var tu=new $e,ef=class extends ti{constructor(t,e=16776960){let n=new Uint16Array([0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7]),i=new Float32Array(24),s=new Dt;s.setIndex(new ae(n,1)),s.setAttribute("position",new ae(i,3)),super(s,new dn({color:e,toneMapped:!1})),this.object=t,this.type="BoxHelper",this.matrixAutoUpdate=!1,this.update()}update(){if(this.object!==void 0&&tu.setFromObject(this.object),tu.isEmpty())return;let t=tu.min,e=tu.max,n=this.geometry.attributes.position,i=n.array;i[0]=e.x,i[1]=e.y,i[2]=e.z,i[3]=t.x,i[4]=e.y,i[5]=e.z,i[6]=t.x,i[7]=t.y,i[8]=e.z,i[9]=e.x,i[10]=t.y,i[11]=e.z,i[12]=e.x,i[13]=e.y,i[14]=t.z,i[15]=t.x,i[16]=e.y,i[17]=t.z,i[18]=t.x,i[19]=t.y,i[20]=t.z,i[21]=e.x,i[22]=t.y,i[23]=t.z,n.needsUpdate=!0,this.geometry.computeBoundingSphere()}setFromObject(t){return this.object=t,this.update(),this}copy(t,e){return super.copy(t,e),this.object=t.object,this}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},nf=class extends ti{constructor(t,e=16776960){let n=new Uint16Array([0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7]),i=[1,1,1,-1,1,1,-1,-1,1,1,-1,1,1,1,-1,-1,1,-1,-1,-1,-1,1,-1,-1],s=new Dt;s.setIndex(new ae(n,1)),s.setAttribute("position",new ht(i,3)),super(s,new dn({color:e,toneMapped:!1})),this.box=t,this.type="Box3Helper",this.geometry.computeBoundingSphere()}updateMatrixWorld(t){let e=this.box;e.isEmpty()||(e.getCenter(this.position),e.getSize(this.scale),this.scale.multiplyScalar(.5),super.updateMatrixWorld(t))}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},rf=class extends Ri{constructor(t,e=1,n=16776960){let i=n,s=[1,-1,0,-1,1,0,-1,-1,0,1,1,0,-1,1,0,-1,-1,0,1,-1,0,1,1,0],a=new Dt;a.setAttribute("position",new ht(s,3)),a.computeBoundingSphere(),super(a,new dn({color:i,toneMapped:!1})),this.type="PlaneHelper",this.plane=t,this.size=e;let o=[1,1,0,-1,1,0,-1,-1,0,1,1,0,-1,-1,0,1,-1,0],l=new Dt;l.setAttribute("position",new ht(o,3)),l.computeBoundingSphere(),this.add(new ne(l,new On({color:i,opacity:.2,transparent:!0,depthWrite:!1,toneMapped:!1})))}updateMatrixWorld(t){this.position.set(0,0,0),this.scale.set(.5*this.size,.5*this.size,1),this.lookAt(this.plane.normal),this.translateZ(-this.plane.constant),super.updateMatrixWorld(t)}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose(),this.children[0].geometry.dispose(),this.children[0].material.dispose()}},sg=new I,eu,Fd,sf=class extends _e{constructor(t=new I(0,0,1),e=new I(0,0,0),n=1,i=16776960,s=n*.2,a=s*.2){super(),this.type="ArrowHelper",eu===void 0&&(eu=new Dt,eu.setAttribute("position",new ht([0,0,0,0,1,0],3)),Fd=new di(.5,1,5,1),Fd.translate(0,-.5,0)),this.position.copy(e),this.line=new Ri(eu,new dn({color:i,toneMapped:!1})),this.line.matrixAutoUpdate=!1,this.add(this.line),this.cone=new ne(Fd,new On({color:i,toneMapped:!1})),this.cone.matrixAutoUpdate=!1,this.add(this.cone),this.setDirection(t),this.setLength(n,s,a)}setDirection(t){if(t.y>.99999)this.quaternion.set(0,0,0,1);else if(t.y<-.99999)this.quaternion.set(1,0,0,0);else{sg.set(t.z,0,-t.x).normalize();let e=Math.acos(t.y);this.quaternion.setFromAxisAngle(sg,e)}}setLength(t,e=t*.2,n=e*.2){this.line.scale.set(1,Math.max(1e-4,t-e),1),this.line.updateMatrix(),this.cone.scale.set(n,e,n),this.cone.position.y=t,this.cone.updateMatrix()}setColor(t){this.line.material.color.set(t),this.cone.material.color.set(t)}copy(t){return super.copy(t,!1),this.line.copy(t.line),this.cone.copy(t.cone),this}dispose(){super.dispose(),this.line.geometry.dispose(),this.line.material.dispose(),this.cone.geometry.dispose(),this.cone.material.dispose()}},af=class extends ti{constructor(t=1){let e=[0,0,0,t,0,0,0,0,0,0,t,0,0,0,0,0,0,t],n=[1,0,0,1,.6,0,0,1,0,.6,1,0,0,0,1,0,.6,1],i=new Dt;i.setAttribute("position",new ht(e,3)),i.setAttribute("color",new ht(n,3));let s=new dn({vertexColors:!0,toneMapped:!1});super(i,s),this.type="AxesHelper"}setColors(t,e,n){let i=new ct,s=this.geometry.attributes.color.array;return i.set(t),i.toArray(s,0),i.toArray(s,3),i.set(e),i.toArray(s,6),i.toArray(s,9),i.set(n),i.toArray(s,12),i.toArray(s,15),this.geometry.attributes.color.needsUpdate=!0,this}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}},of=class{constructor(){this.type="ShapePath",this.color=new ct,this.subPaths=[],this.currentPath=null,this.userData={}}moveTo(t,e){return this.currentPath=new Br,this.subPaths.push(this.currentPath),this.currentPath.moveTo(t,e),this}lineTo(t,e){return this.currentPath.lineTo(t,e),this}quadraticCurveTo(t,e,n,i){return this.currentPath.quadraticCurveTo(t,e,n,i),this}bezierCurveTo(t,e,n,i,s,a){return this.currentPath.bezierCurveTo(t,e,n,i,s,a),this}splineThru(t){return this.currentPath.splineThru(t),this}toShapes(){function t(l,c){let h=!1,f=c.length;for(let u=0,d=f-1;u<f;d=u++){let p=c[u],v=c[d];p.y>l.y!=v.y>l.y&&l.x<(v.x-p.x)*(l.y-p.y)/(v.y-p.y)+p.x&&(h=!h)}return h}function e(l,c){let h=c.getCenter(new it);if(t(h,l))return h;let f=h.y,u=[],d=l.length;for(let p=0;p<d;p++){let v=l[p],g=l[(p+1)%d];if(v.y>f!=g.y>f){let m=v.x+(f-v.y)*(g.x-v.x)/(g.y-v.y);u.push(m)}}return u.length>1&&(u.sort((p,v)=>p-v),h.x=(u[0]+u[1])/2),h}let n=this.userData.style&&this.userData.style.fillRule||"nonzero";n!=="nonzero"&&n!=="evenodd"&&(Tt('Fill-rule "'+n+'" is not supported, falling back to "nonzero".'),n="nonzero");let i=n==="nonzero"?(l=>l!==0):(l=>(l&1)!==0),s=[];for(let l of this.subPaths){let c=l.getPoints();if(c.length<3)continue;let h=ui.area(c);if(h===0)continue;let f=new ec;for(let u=0;u<c.length;u++)f.expandByPoint(c[u]);s.push({subPath:l,points:c,boundingBox:f,interiorPoint:e(c,f),absArea:Math.abs(h),winding:h<0?-1:1,container:null,exclude:!1,role:null})}s.sort((l,c)=>c.absArea-l.absArea);for(let l=0;l<s.length;l++){let c=s[l],h=0;for(let f=l-1;f>=0;f--){let u=s[f];if(u.boundingBox.containsBox(c.boundingBox)&&t(c.interiorPoint,u.points)){c.container=u.exclude?u.container:u,h=u.winding,c.winding+=h;break}}i(c.winding)===i(h)&&(c.exclude=!0)}for(let l of s)l.exclude||(l.role=l.container===null||l.container.role==="hole"?"outer":"hole");let a=[],o=new Map;for(let l of s){if(l.exclude||l.role!=="outer")continue;let c=new zr;c.curves=l.subPath.curves,a.push(c),o.set(l,c)}for(let l of s){if(l.exclude||l.role!=="hole")continue;let c=o.get(l.container);if(!c)continue;let h=new Br;h.curves=l.subPath.curves,c.holes.push(h)}return a}},lf=class extends qn{constructor(t,e=null){super(),this.object=t,this.domElement=e,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(t){this.domElement!==null&&this.disconnect(),this.domElement=t}disconnect(){}dispose(){}update(){}};function Zy(r,t){let e=r.image&&r.image.width?r.image.width/r.image.height:1;return e>t?(r.repeat.x=1,r.repeat.y=e/t,r.offset.x=0,r.offset.y=(1-r.repeat.y)/2):(r.repeat.x=t/e,r.repeat.y=1,r.offset.x=(1-r.repeat.x)/2,r.offset.y=0),r}function $y(r,t){let e=r.image&&r.image.width?r.image.width/r.image.height:1;return e>t?(r.repeat.x=t/e,r.repeat.y=1,r.offset.x=(1-r.repeat.x)/2,r.offset.y=0):(r.repeat.x=1,r.repeat.y=e/t,r.offset.x=0,r.offset.y=(1-r.repeat.y)/2),r}function Jy(r){return r.repeat.x=1,r.repeat.y=1,r.offset.x=0,r.offset.y=0,r}function Tf(r,t,e,n){let i=Ky(n);switch(e){case Mf:return r*t;case ac:return r*t/i.components*i.byteLength;case ro:return r*t/i.components*i.byteLength;case _r:return r*t*2/i.components*i.byteLength;case oc:return r*t*2/i.components*i.byteLength;case Sf:return r*t*3/i.components*i.byteLength;case nn:return r*t*4/i.components*i.byteLength;case lc:return r*t*4/i.components*i.byteLength;case so:case ao:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*8;case oo:case lo:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*16;case hc:case fc:return Math.max(r,16)*Math.max(t,8)/4;case cc:case uc:return Math.max(r,8)*Math.max(t,8)/2;case dc:case pc:case gc:case _c:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*8;case mc:case co:case xc:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*16;case vc:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*16;case yc:return Math.floor((r+4)/5)*Math.floor((t+3)/4)*16;case Mc:return Math.floor((r+4)/5)*Math.floor((t+4)/5)*16;case Sc:return Math.floor((r+5)/6)*Math.floor((t+4)/5)*16;case bc:return Math.floor((r+5)/6)*Math.floor((t+5)/6)*16;case Ec:return Math.floor((r+7)/8)*Math.floor((t+4)/5)*16;case wc:return Math.floor((r+7)/8)*Math.floor((t+5)/6)*16;case Tc:return Math.floor((r+7)/8)*Math.floor((t+7)/8)*16;case Ac:return Math.floor((r+9)/10)*Math.floor((t+4)/5)*16;case Rc:return Math.floor((r+9)/10)*Math.floor((t+5)/6)*16;case Cc:return Math.floor((r+9)/10)*Math.floor((t+7)/8)*16;case Pc:return Math.floor((r+9)/10)*Math.floor((t+9)/10)*16;case Ic:return Math.floor((r+11)/12)*Math.floor((t+9)/10)*16;case Lc:return Math.floor((r+11)/12)*Math.floor((t+11)/12)*16;case Dc:case Nc:case Fc:return Math.ceil(r/4)*Math.ceil(t/4)*16;case Uc:case Oc:return Math.ceil(r/4)*Math.ceil(t/4)*8;case ho:case Bc:return Math.ceil(r/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function Ky(r){switch(r){case ln:case _f:return{byteLength:1,components:1};case Us:case xf:case sn:return{byteLength:2,components:1};case rc:case sc:return{byteLength:2,components:4};case ii:case ic:case en:return{byteLength:4,components:1};case vf:case yf:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${r}.`)}var cf=class{static contain(t,e){return Zy(t,e)}static cover(t,e){return $y(t,e)}static fill(t){return Jy(t)}static getByteLength(t,e,n,i){return Tf(t,e,n,i)}};typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"186"}}));typeof window<"u"&&(window.__THREE__?Tt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="186");function U_(){let r=null,t=!1,e=null,n=null;function i(s,a){n=r.requestAnimationFrame(i),e(s,a)}return{start:function(){t!==!0&&e!==null&&r!==null&&(n=r.requestAnimationFrame(i),t=!0)},stop:function(){r!==null&&r.cancelAnimationFrame(n),t=!1},setAnimationLoop:function(s){e=s},setContext:function(s){r=s}}}function jy(r){let t=new WeakMap;function e(o,l){let c=o.array,h=o.usage,f=c.byteLength,u=r.createBuffer();r.bindBuffer(l,u),r.bufferData(l,c,h),o.onUploadCallback();let d;if(c instanceof Float32Array)d=r.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)d=r.HALF_FLOAT;else if(c instanceof Uint16Array)o.isFloat16BufferAttribute?d=r.HALF_FLOAT:d=r.UNSIGNED_SHORT;else if(c instanceof Int16Array)d=r.SHORT;else if(c instanceof Uint32Array)d=r.UNSIGNED_INT;else if(c instanceof Int32Array)d=r.INT;else if(c instanceof Int8Array)d=r.BYTE;else if(c instanceof Uint8Array)d=r.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)d=r.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:u,type:d,bytesPerElement:c.BYTES_PER_ELEMENT,version:o.version,size:f}}function n(o,l,c){let h=l.array,f=l.updateRanges;if(r.bindBuffer(c,o),f.length===0)r.bufferSubData(c,0,h);else{f.sort((d,p)=>d.start-p.start);let u=0;for(let d=1;d<f.length;d++){let p=f[u],v=f[d];v.start<=p.start+p.count+1?p.count=Math.max(p.count,v.start+v.count-p.start):(++u,f[u]=v)}f.length=u+1;for(let d=0,p=f.length;d<p;d++){let v=f[d];r.bufferSubData(c,v.start*h.BYTES_PER_ELEMENT,h,v.start,v.count)}l.clearUpdateRanges()}l.onUploadCallback()}function i(o){return o.isInterleavedBufferAttribute&&(o=o.data),t.get(o)}function s(o){o.isInterleavedBufferAttribute&&(o=o.data);let l=t.get(o);l&&(r.deleteBuffer(l.buffer),t.delete(o))}function a(o,l){if(o.isInterleavedBufferAttribute&&(o=o.data),o.isGLBufferAttribute){let h=t.get(o);(!h||h.version<o.version)&&t.set(o,{buffer:o.buffer,type:o.type,bytesPerElement:o.elementSize,version:o.version});return}let c=t.get(o);if(c===void 0)t.set(o,e(o,l));else if(c.version<o.version){if(c.size!==o.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(c.buffer,o,l),c.version=o.version}}return{get:i,remove:s,update:a}}var Qy=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,tM=`#ifdef USE_ALPHAHASH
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
#endif`,eM=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,nM=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,iM=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,rM=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,sM=`#ifdef USE_AOMAP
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
#endif`,aM=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,oM=`#ifdef USE_BATCHING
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
#endif`,lM=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,cM=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,hM=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,uM=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,fM=`#ifdef USE_IRIDESCENCE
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
#endif`,dM=`#ifdef USE_BUMPMAP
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
#endif`,pM=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,mM=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,gM=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,_M=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,xM=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,vM=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,yM=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,MM=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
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
#endif`,SM=`#define PI 3.141592653589793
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
} // validated`,bM=`#ifdef ENVMAP_TYPE_CUBE_UV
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
#endif`,EM=`vec3 transformedNormal = objectNormal;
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
#endif`,wM=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,TM=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,AM=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,RM=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,CM="gl_FragColor = linearToOutputTexel( gl_FragColor );",PM=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,IM=`#ifdef USE_ENVMAP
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
#endif`,LM=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
#endif`,DM=`#ifdef USE_ENVMAP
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
#endif`,NM=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,FM=`#ifdef USE_ENVMAP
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
#endif`,UM=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,OM=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,BM=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,zM=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,HM=`#ifdef USE_GRADIENTMAP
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
}`,kM=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,GM=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,VM=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,WM=`uniform bool receiveShadow;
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
#include <lightprobes_pars_fragment>`,XM=`#ifdef USE_ENVMAP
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
#endif`,qM=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,YM=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,ZM=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,$M=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,JM=`PhysicalMaterial material;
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
#endif`,KM=`uniform sampler2D dfgLUT;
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
}`,jM=`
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
#endif`,QM=`#if defined( RE_IndirectDiffuse )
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
#endif`,t1=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,e1=`#ifdef USE_LIGHT_PROBES_GRID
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
#endif`,n1=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,i1=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,r1=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,s1=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,a1=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,o1=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,l1=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,c1=`#if defined( USE_POINTS_UV )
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
#endif`,h1=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,u1=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,f1=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,d1=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,p1=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,m1=`#ifdef USE_MORPHTARGETS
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
#endif`,g1=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,_1=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,x1=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,v1=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,y1=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,M1=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,S1=`#ifdef USE_NORMALMAP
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
#endif`,b1=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,E1=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,w1=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,T1=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,A1=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,R1=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,C1=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,P1=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,I1=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,L1=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,D1=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,N1=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,F1=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,U1=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,O1=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,B1=`float getShadowMask() {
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
}`,z1=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,H1=`#ifdef USE_SKINNING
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
#endif`,k1=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,G1=`#ifdef USE_SKINNING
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
#endif`,V1=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,W1=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,X1=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,q1=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,Y1=`#ifdef USE_TRANSMISSION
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
#endif`,Z1=`#ifdef USE_TRANSMISSION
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
#endif`,$1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,J1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,K1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,j1=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Q1=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,tS=`uniform sampler2D t2D;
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
}`,eS=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,nS=`#ifdef ENVMAP_TYPE_CUBE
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
}`,iS=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,rS=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,sS=`#include <common>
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
}`,aS=`#if DEPTH_PACKING == 3200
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
}`,oS=`#define DISTANCE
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
}`,lS=`#define DISTANCE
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
}`,cS=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,hS=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,uS=`uniform float scale;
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
}`,fS=`uniform vec3 diffuse;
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
}`,dS=`#include <common>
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
}`,pS=`uniform vec3 diffuse;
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
}`,mS=`#define LAMBERT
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
}`,gS=`#define LAMBERT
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
}`,_S=`#define MATCAP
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
}`,xS=`#define MATCAP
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
}`,vS=`#define NORMAL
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
}`,yS=`#define NORMAL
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
}`,MS=`#define PHONG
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
}`,SS=`#define PHONG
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
}`,bS=`#define STANDARD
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
}`,ES=`#define STANDARD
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
}`,wS=`#define TOON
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
}`,TS=`#define TOON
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
}`,AS=`uniform float size;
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
}`,RS=`uniform vec3 diffuse;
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
}`,CS=`#include <common>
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
}`,PS=`uniform vec3 color;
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
}`,IS=`uniform float rotation;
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
}`,LS=`uniform vec3 diffuse;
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
}`,Yt={alphahash_fragment:Qy,alphahash_pars_fragment:tM,alphamap_fragment:eM,alphamap_pars_fragment:nM,alphatest_fragment:iM,alphatest_pars_fragment:rM,aomap_fragment:sM,aomap_pars_fragment:aM,batching_pars_vertex:oM,batching_vertex:lM,begin_vertex:cM,beginnormal_vertex:hM,bsdfs:uM,iridescence_fragment:fM,bumpmap_pars_fragment:dM,clipping_planes_fragment:pM,clipping_planes_pars_fragment:mM,clipping_planes_pars_vertex:gM,clipping_planes_vertex:_M,color_fragment:xM,color_pars_fragment:vM,color_pars_vertex:yM,color_vertex:MM,common:SM,cube_uv_reflection_fragment:bM,defaultnormal_vertex:EM,displacementmap_pars_vertex:wM,displacementmap_vertex:TM,emissivemap_fragment:AM,emissivemap_pars_fragment:RM,colorspace_fragment:CM,colorspace_pars_fragment:PM,envmap_fragment:IM,envmap_common_pars_fragment:LM,envmap_pars_fragment:DM,envmap_pars_vertex:NM,envmap_physical_pars_fragment:XM,envmap_vertex:FM,fog_vertex:UM,fog_pars_vertex:OM,fog_fragment:BM,fog_pars_fragment:zM,gradientmap_pars_fragment:HM,lightmap_pars_fragment:kM,lights_lambert_fragment:GM,lights_lambert_pars_fragment:VM,lights_pars_begin:WM,lights_toon_fragment:qM,lights_toon_pars_fragment:YM,lights_phong_fragment:ZM,lights_phong_pars_fragment:$M,lights_physical_fragment:JM,lights_physical_pars_fragment:KM,lights_fragment_begin:jM,lights_fragment_maps:QM,lights_fragment_end:t1,lightprobes_pars_fragment:e1,logdepthbuf_fragment:n1,logdepthbuf_pars_fragment:i1,logdepthbuf_pars_vertex:r1,logdepthbuf_vertex:s1,map_fragment:a1,map_pars_fragment:o1,map_particle_fragment:l1,map_particle_pars_fragment:c1,metalnessmap_fragment:h1,metalnessmap_pars_fragment:u1,morphinstance_vertex:f1,morphcolor_vertex:d1,morphnormal_vertex:p1,morphtarget_pars_vertex:m1,morphtarget_vertex:g1,normal_fragment_begin:_1,normal_fragment_maps:x1,normal_pars_fragment:v1,normal_pars_vertex:y1,normal_vertex:M1,normalmap_pars_fragment:S1,clearcoat_normal_fragment_begin:b1,clearcoat_normal_fragment_maps:E1,clearcoat_pars_fragment:w1,iridescence_pars_fragment:T1,opaque_fragment:A1,packing:R1,premultiplied_alpha_fragment:C1,project_vertex:P1,dithering_fragment:I1,dithering_pars_fragment:L1,roughnessmap_fragment:D1,roughnessmap_pars_fragment:N1,shadowmap_pars_fragment:F1,shadowmap_pars_vertex:U1,shadowmap_vertex:O1,shadowmask_pars_fragment:B1,skinbase_vertex:z1,skinning_pars_vertex:H1,skinning_vertex:k1,skinnormal_vertex:G1,specularmap_fragment:V1,specularmap_pars_fragment:W1,tonemapping_fragment:X1,tonemapping_pars_fragment:q1,transmission_fragment:Y1,transmission_pars_fragment:Z1,uv_pars_fragment:$1,uv_pars_vertex:J1,uv_vertex:K1,worldpos_vertex:j1,background_vert:Q1,background_frag:tS,backgroundCube_vert:eS,backgroundCube_frag:nS,cube_vert:iS,cube_frag:rS,depth_vert:sS,depth_frag:aS,distance_vert:oS,distance_frag:lS,equirect_vert:cS,equirect_frag:hS,linedashed_vert:uS,linedashed_frag:fS,meshbasic_vert:dS,meshbasic_frag:pS,meshlambert_vert:mS,meshlambert_frag:gS,meshmatcap_vert:_S,meshmatcap_frag:xS,meshnormal_vert:vS,meshnormal_frag:yS,meshphong_vert:MS,meshphong_frag:SS,meshphysical_vert:bS,meshphysical_frag:ES,meshtoon_vert:wS,meshtoon_frag:TS,points_vert:AS,points_frag:RS,shadow_vert:CS,shadow_frag:PS,sprite_vert:IS,sprite_frag:LS},At={common:{diffuse:{value:new ct(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Qt},alphaMap:{value:null},alphaMapTransform:{value:new Qt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Qt}},envmap:{envMap:{value:null},envMapRotation:{value:new Qt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Qt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Qt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Qt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Qt},normalScale:{value:new it(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Qt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Qt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Qt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Qt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new ct(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:null},probesMin:{value:new I},probesMax:{value:new I},probesResolution:{value:new I}},points:{diffuse:{value:new ct(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Qt},alphaTest:{value:0},uvTransform:{value:new Qt}},sprite:{diffuse:{value:new ct(16777215)},opacity:{value:1},center:{value:new it(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Qt},alphaMap:{value:null},alphaMapTransform:{value:new Qt},alphaTest:{value:0}}},Di={basic:{uniforms:An([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.fog]),vertexShader:Yt.meshbasic_vert,fragmentShader:Yt.meshbasic_frag},lambert:{uniforms:An([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.fog,At.lights,{emissive:{value:new ct(0)},envMapIntensity:{value:1}}]),vertexShader:Yt.meshlambert_vert,fragmentShader:Yt.meshlambert_frag},phong:{uniforms:An([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.fog,At.lights,{emissive:{value:new ct(0)},specular:{value:new ct(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Yt.meshphong_vert,fragmentShader:Yt.meshphong_frag},standard:{uniforms:An([At.common,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.roughnessmap,At.metalnessmap,At.fog,At.lights,{emissive:{value:new ct(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Yt.meshphysical_vert,fragmentShader:Yt.meshphysical_frag},toon:{uniforms:An([At.common,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.gradientmap,At.fog,At.lights,{emissive:{value:new ct(0)}}]),vertexShader:Yt.meshtoon_vert,fragmentShader:Yt.meshtoon_frag},matcap:{uniforms:An([At.common,At.bumpmap,At.normalmap,At.displacementmap,At.fog,{matcap:{value:null}}]),vertexShader:Yt.meshmatcap_vert,fragmentShader:Yt.meshmatcap_frag},points:{uniforms:An([At.points,At.fog]),vertexShader:Yt.points_vert,fragmentShader:Yt.points_frag},dashed:{uniforms:An([At.common,At.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Yt.linedashed_vert,fragmentShader:Yt.linedashed_frag},depth:{uniforms:An([At.common,At.displacementmap]),vertexShader:Yt.depth_vert,fragmentShader:Yt.depth_frag},normal:{uniforms:An([At.common,At.bumpmap,At.normalmap,At.displacementmap,{opacity:{value:1}}]),vertexShader:Yt.meshnormal_vert,fragmentShader:Yt.meshnormal_frag},sprite:{uniforms:An([At.sprite,At.fog]),vertexShader:Yt.sprite_vert,fragmentShader:Yt.sprite_frag},background:{uniforms:{uvTransform:{value:new Qt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Yt.background_vert,fragmentShader:Yt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Qt}},vertexShader:Yt.backgroundCube_vert,fragmentShader:Yt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Yt.cube_vert,fragmentShader:Yt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Yt.equirect_vert,fragmentShader:Yt.equirect_frag},distance:{uniforms:An([At.common,At.displacementmap,{referencePosition:{value:new I},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Yt.distance_vert,fragmentShader:Yt.distance_frag},shadow:{uniforms:An([At.lights,At.fog,{color:{value:new ct(0)},opacity:{value:1}}]),vertexShader:Yt.shadow_vert,fragmentShader:Yt.shadow_frag}};Di.physical={uniforms:An([Di.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Qt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Qt},clearcoatNormalScale:{value:new it(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Qt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Qt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Qt},sheen:{value:0},sheenColor:{value:new ct(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Qt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Qt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Qt},transmissionSamplerSize:{value:new it},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Qt},attenuationDistance:{value:0},attenuationColor:{value:new ct(0)},specularColor:{value:new ct(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Qt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Qt},anisotropyVector:{value:new it},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Qt}}]),vertexShader:Yt.meshphysical_vert,fragmentShader:Yt.meshphysical_frag};var Af={r:0,b:0,g:0},DS=new Gt,O_=new Qt;O_.set(-1,0,0,0,1,0,0,0,1);function NS(r,t,e,n,i,s){let a=new ct(0),o=i===!0?0:1,l,c,h=null,f=0,u=null;function d(E){let x=E.isScene===!0?E.background:null;if(x&&x.isTexture){let _=E.backgroundBlurriness>0;x=t.get(x,_)}return x}function p(E){let x=!1,_=d(E);_===null?g(a,o):_&&_.isColor&&(g(_,1),x=!0);let y=r.xr.getEnvironmentBlendMode();y==="additive"?e.buffers.color.setClear(0,0,0,1,s):y==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,s),(r.autoClear||x)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),r.clear(r.autoClearColor,r.autoClearDepth,r.autoClearStencil))}function v(E,x){let _=d(x);_&&(_.isCubeTexture||_.mapping===Ns)?(c===void 0&&(c=new ne(new Xe(1,1,1),new Te({name:"BackgroundCubeMaterial",uniforms:Bs(Di.backgroundCube.uniforms),vertexShader:Di.backgroundCube.vertexShader,fragmentShader:Di.backgroundCube.fragmentShader,side:on,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(y,S,w){this.matrixWorld.copyPosition(w.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=_,c.material.uniforms.backgroundBlurriness.value=x.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=x.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(DS.makeRotationFromEuler(x.backgroundRotation)).transpose(),_.isCubeTexture&&_.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(O_),c.material.toneMapped=se.getTransfer(_.colorSpace)!==pe,(h!==_||f!==_.version||u!==r.toneMapping)&&(c.material.needsUpdate=!0,h=_,f=_.version,u=r.toneMapping),c.layers.enableAll(),E.unshift(c,c.geometry,c.material,0,0,null)):_&&_.isTexture&&(l===void 0&&(l=new ne(new ei(2,2),new Te({name:"BackgroundMaterial",uniforms:Bs(Di.background.uniforms),vertexShader:Di.background.vertexShader,fragmentShader:Di.background.fragmentShader,side:pr,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=_,l.material.uniforms.backgroundIntensity.value=x.backgroundIntensity,l.material.toneMapped=se.getTransfer(_.colorSpace)!==pe,_.matrixAutoUpdate===!0&&_.updateMatrix(),l.material.uniforms.uvTransform.value.copy(_.matrix),(h!==_||f!==_.version||u!==r.toneMapping)&&(l.material.needsUpdate=!0,h=_,f=_.version,u=r.toneMapping),l.layers.enableAll(),E.unshift(l,l.geometry,l.material,0,0,null))}function g(E,x){E.getRGB(Af,Np(r)),e.buffers.color.setClear(Af.r,Af.g,Af.b,x,s)}function m(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return a},setClearColor:function(E,x=1){a.set(E),o=x,g(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(E){o=E,g(a,o)},render:p,addToRenderList:v,dispose:m}}function FS(r,t){let e=r.getParameter(r.MAX_VERTEX_ATTRIBS),n={},i=u(null),s=i,a=!1;function o(D,U,O,N,k){let J=!1,Z=f(D,N,O,U);s!==Z&&(s=Z,c(s.object)),J=d(D,N,O,k),J&&p(D,N,O,k),k!==null&&t.update(k,r.ELEMENT_ARRAY_BUFFER),(J||a)&&(a=!1,_(D,U,O,N),k!==null&&r.bindBuffer(r.ELEMENT_ARRAY_BUFFER,t.get(k).buffer))}function l(){return r.createVertexArray()}function c(D){return r.bindVertexArray(D)}function h(D){return r.deleteVertexArray(D)}function f(D,U,O,N){let k=N.wireframe===!0,J=n[U.id];J===void 0&&(J={},n[U.id]=J);let Z=D.isInstancedMesh===!0?D.id:0,ut=J[Z];ut===void 0&&(ut={},J[Z]=ut);let j=ut[O.id];j===void 0&&(j={},ut[O.id]=j);let at=j[k];return at===void 0&&(at=u(l()),j[k]=at),at}function u(D){let U=[],O=[],N=[];for(let k=0;k<e;k++)U[k]=0,O[k]=0,N[k]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:U,enabledAttributes:O,attributeDivisors:N,object:D,attributes:{},index:null}}function d(D,U,O,N){let k=s.attributes,J=U.attributes,Z=0,ut=O.getAttributes();for(let j in ut)if(ut[j].location>=0){let ot=k[j],Ht=J[j];if(Ht===void 0&&(j==="instanceMatrix"&&D.instanceMatrix&&(Ht=D.instanceMatrix),j==="instanceColor"&&D.instanceColor&&(Ht=D.instanceColor)),ot===void 0||ot.attribute!==Ht||Ht&&ot.data!==Ht.data)return!0;Z++}return s.attributesNum!==Z||s.index!==N}function p(D,U,O,N){let k={},J=U.attributes,Z=0,ut=O.getAttributes();for(let j in ut)if(ut[j].location>=0){let ot=J[j];ot===void 0&&(j==="instanceMatrix"&&D.instanceMatrix&&(ot=D.instanceMatrix),j==="instanceColor"&&D.instanceColor&&(ot=D.instanceColor));let Ht={};Ht.attribute=ot,ot&&ot.data&&(Ht.data=ot.data),k[j]=Ht,Z++}s.attributes=k,s.attributesNum=Z,s.index=N}function v(){let D=s.newAttributes;for(let U=0,O=D.length;U<O;U++)D[U]=0}function g(D){m(D,0)}function m(D,U){let O=s.newAttributes,N=s.enabledAttributes,k=s.attributeDivisors;O[D]=1,N[D]===0&&(r.enableVertexAttribArray(D),N[D]=1),k[D]!==U&&(r.vertexAttribDivisor(D,U),k[D]=U)}function E(){let D=s.newAttributes,U=s.enabledAttributes;for(let O=0,N=U.length;O<N;O++)U[O]!==D[O]&&(r.disableVertexAttribArray(O),U[O]=0)}function x(D,U,O,N,k,J,Z){Z===!0?r.vertexAttribIPointer(D,U,O,k,J):r.vertexAttribPointer(D,U,O,N,k,J)}function _(D,U,O,N){v();let k=N.attributes,J=O.getAttributes(),Z=U.defaultAttributeValues;for(let ut in J){let j=J[ut];if(j.location>=0){let at=k[ut];if(at===void 0&&(ut==="instanceMatrix"&&D.instanceMatrix&&(at=D.instanceMatrix),ut==="instanceColor"&&D.instanceColor&&(at=D.instanceColor)),at!==void 0){let ot=at.normalized,Ht=at.itemSize,Ft=t.get(at);if(Ft===void 0)continue;let fe=Ft.buffer,te=Ft.type,jt=Ft.bytesPerElement,tt=te===r.INT||te===r.UNSIGNED_INT||at.gpuType===ic;if(at.isInterleavedBufferAttribute){let st=at.data,Mt=st.stride,Zt=at.offset;if(st.isInstancedInterleavedBuffer){for(let Ct=0;Ct<j.locationSize;Ct++)m(j.location+Ct,st.meshPerAttribute);D.isInstancedMesh!==!0&&N._maxInstanceCount===void 0&&(N._maxInstanceCount=st.meshPerAttribute*st.count)}else for(let Ct=0;Ct<j.locationSize;Ct++)g(j.location+Ct);r.bindBuffer(r.ARRAY_BUFFER,fe);for(let Ct=0;Ct<j.locationSize;Ct++)x(j.location+Ct,Ht/j.locationSize,te,ot,Mt*jt,(Zt+Ht/j.locationSize*Ct)*jt,tt)}else{if(at.isInstancedBufferAttribute){for(let st=0;st<j.locationSize;st++)m(j.location+st,at.meshPerAttribute);D.isInstancedMesh!==!0&&N._maxInstanceCount===void 0&&(N._maxInstanceCount=at.meshPerAttribute*at.count)}else for(let st=0;st<j.locationSize;st++)g(j.location+st);r.bindBuffer(r.ARRAY_BUFFER,fe);for(let st=0;st<j.locationSize;st++)x(j.location+st,Ht/j.locationSize,te,ot,Ht*jt,Ht/j.locationSize*st*jt,tt)}}else if(Z!==void 0){let ot=Z[ut];if(ot!==void 0)switch(ot.length){case 2:r.vertexAttrib2fv(j.location,ot);break;case 3:r.vertexAttrib3fv(j.location,ot);break;case 4:r.vertexAttrib4fv(j.location,ot);break;default:r.vertexAttrib1fv(j.location,ot)}}}}E()}function y(){T();for(let D in n){let U=n[D];for(let O in U){let N=U[O];for(let k in N){let J=N[k];for(let Z in J)h(J[Z].object),delete J[Z];delete N[k]}}delete n[D]}}function S(D){if(n[D.id]===void 0)return;let U=n[D.id];for(let O in U){let N=U[O];for(let k in N){let J=N[k];for(let Z in J)h(J[Z].object),delete J[Z];delete N[k]}}delete n[D.id]}function w(D){for(let U in n){let O=n[U];for(let N in O){let k=O[N];if(k[D.id]===void 0)continue;let J=k[D.id];for(let Z in J)h(J[Z].object),delete J[Z];delete k[D.id]}}}function b(D){for(let U in n){let O=n[U],N=D.isInstancedMesh===!0?D.id:0,k=O[N];if(k!==void 0){for(let J in k){let Z=k[J];for(let ut in Z)h(Z[ut].object),delete Z[ut];delete k[J]}delete O[N],Object.keys(O).length===0&&delete n[U]}}}function T(){P(),a=!0,s!==i&&(s=i,c(s.object))}function P(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:o,reset:T,resetDefaultState:P,dispose:y,releaseStatesOfGeometry:S,releaseStatesOfObject:b,releaseStatesOfProgram:w,initAttributes:v,enableAttribute:g,disableUnusedAttributes:E}}function US(r,t,e){let n;function i(l){n=l}function s(l,c){r.drawArrays(n,l,c),e.update(c,n,1)}function a(l,c,h){h!==0&&(r.drawArraysInstanced(n,l,c,h),e.update(c,n,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let u=0;for(let d=0;d<h;d++)u+=c[d];e.update(u,n,1)}this.setMode=i,this.render=s,this.renderInstances=a,this.renderMultiDraw=o}function OS(r,t,e,n){let i;function s(){if(i!==void 0)return i;if(t.has("EXT_texture_filter_anisotropic")===!0){let w=t.get("EXT_texture_filter_anisotropic");i=r.getParameter(w.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function a(w){return!(w!==nn&&n.convert(w)!==r.getParameter(r.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(w){let b=w===sn&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(w!==ln&&w!==en&&!b&&n.convert(w)!==r.getParameter(r.IMPLEMENTATION_COLOR_READ_TYPE))}function l(w){if(w==="highp"){if(r.getShaderPrecisionFormat(r.VERTEX_SHADER,r.HIGH_FLOAT).precision>0&&r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.HIGH_FLOAT).precision>0)return"highp";w="mediump"}return w==="mediump"&&r.getShaderPrecisionFormat(r.VERTEX_SHADER,r.MEDIUM_FLOAT).precision>0&&r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(Tt("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let f=e.logarithmicDepthBuffer===!0,u=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control");e.reversedDepthBuffer===!0&&u===!1&&Tt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.");let d=r.getParameter(r.MAX_TEXTURE_IMAGE_UNITS),p=r.getParameter(r.MAX_VERTEX_TEXTURE_IMAGE_UNITS),v=r.getParameter(r.MAX_TEXTURE_SIZE),g=r.getParameter(r.MAX_CUBE_MAP_TEXTURE_SIZE),m=r.getParameter(r.MAX_VERTEX_ATTRIBS),E=r.getParameter(r.MAX_VERTEX_UNIFORM_VECTORS),x=r.getParameter(r.MAX_VARYING_VECTORS),_=r.getParameter(r.MAX_FRAGMENT_UNIFORM_VECTORS),y=r.getParameter(r.MAX_SAMPLES),S=r.getParameter(r.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:s,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:f,reversedDepthBuffer:u,maxTextures:d,maxVertexTextures:p,maxTextureSize:v,maxCubemapSize:g,maxAttributes:m,maxVertexUniforms:E,maxVaryings:x,maxFragmentUniforms:_,maxSamples:y,samples:S}}function BS(r){let t=this,e=null,n=0,i=!1,s=!1,a=new ci,o=new Qt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(f,u){let d=f.length!==0||u||n!==0||i;return i=u,n=f.length,d},this.beginShadows=function(){s=!0,h(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(f,u){e=h(f,u,0)},this.setState=function(f,u,d){let p=f.clippingPlanes,v=f.clipIntersection,g=f.clipShadows,m=r.get(f);if(!i||p===null||p.length===0||s&&!g)s?h(null):c();else{let E=s?0:n,x=E*4,_=m.clippingState||null;l.value=_,_=h(p,u,x,d);for(let y=0;y!==x;++y)_[y]=e[y];m.clippingState=_,this.numIntersection=v?this.numPlanes:0,this.numPlanes+=E}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=n>0),t.numPlanes=n,t.numIntersection=0}function h(f,u,d,p){let v=f!==null?f.length:0,g=null;if(v!==0){if(g=l.value,p!==!0||g===null){let m=d+v*4,E=u.matrixWorldInverse;o.getNormalMatrix(E),(g===null||g.length<m)&&(g=new Float32Array(m));for(let x=0,_=d;x!==v;++x,_+=4)a.copy(f[x]).applyMatrix4(E,o),a.normal.toArray(g,_),g[_+3]=a.constant}l.value=g,l.needsUpdate=!0}return t.numPlanes=v,t.numIntersection=0,g}}var fo=4,zS=6,HS=20,kS=256,Vc=new mi,m_=new ct,Vp=null,Wp=0,Xp=0,qp=!1,GS=new I,zs=new I,Hs=class{constructor(t){this._renderer=t,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._sizeLods=[],this._lodMeshes=[],this._backgroundBox=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null}fromScene(t,e=0,n=.1,i=100,s={}){let{size:a=256,position:o=GS}=s;Vp=this._renderer.getRenderTarget(),Wp=this._renderer.getActiveCubeFace(),Xp=this._renderer.getActiveMipmapLevel(),qp=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(a);let l=this._allocateTargets();return l.depthBuffer=!0,this._sceneToCubeUV(t,n,i,l,o),e>0&&this._blur(l,0,0,e),this._applyPMREM(l),this._cleanup(l),l}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=x_(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=__(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._backgroundBox!==null&&(this._backgroundBox.geometry.dispose(),this._backgroundBox.material.dispose())}_setSize(t){this._lodMax=Math.floor(Math.log2(t)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let t=0;t<this._lodMeshes.length;t++)this._lodMeshes[t].geometry.dispose()}_cleanup(t){this._renderer.setRenderTarget(Vp,Wp,Xp),this._renderer.xr.enabled=qp,t.scissorTest=!1,uo(t,0,0,t.width,t.height)}_fromTexture(t,e){t.mapping===Li||t.mapping===mr?this._setSize(t.image.length===0?16:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4),Vp=this._renderer.getRenderTarget(),Wp=this._renderer.getActiveCubeFace(),Xp=this._renderer.getActiveMipmapLevel(),qp=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let n=e||this._allocateTargets();return this._textureToCubeUV(t,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let t=3*Math.max(this._cubeSize,112),e=4*this._cubeSize,n={magFilter:ye,minFilter:ye,generateMipmaps:!1,type:sn,format:nn,colorSpace:lr,depthBuffer:!1},i=g_(t,e,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==t||this._pingPongRenderTarget.height!==e){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=g_(t,e,n);let{_lodMax:s}=this;({lodMeshes:this._lodMeshes,sizeLods:this._sizeLods}=VS(s)),this._blurMaterial=XS(s,t,e),this._ggxMaterial=WS(s,t,e)}return i}_compileMaterial(t){let e=new ne(new Dt,t);this._renderer.compile(e,Vc)}_sceneToCubeUV(t,e,n,i,s){let l=new Ge(90,1,e,n),c=[1,-1,1,1,1,1],h=[1,1,1,-1,-1,-1],f=this._renderer,u=f.autoClear,d=f.toneMapping;f.getClearColor(m_),f.toneMapping=gi,f.autoClear=!1,f.state.buffers.depth.getReversed()&&(f.setRenderTarget(i),f.clearDepth(),f.setRenderTarget(null)),this._backgroundBox===null&&(this._backgroundBox=new ne(new Xe,new On({name:"PMREM.Background",side:on,depthWrite:!1,depthTest:!1})));let v=this._backgroundBox,g=v.material,m=!1,E=t.background;E?E.isColor&&(g.color.copy(E),t.background=null,m=!0):(g.color.copy(m_),m=!0);for(let x=0;x<6;x++){let _=x%3;_===0?(l.up.set(0,c[x],0),l.position.set(s.x,s.y,s.z),l.lookAt(s.x+h[x],s.y,s.z)):_===1?(l.up.set(0,0,c[x]),l.position.set(s.x,s.y,s.z),l.lookAt(s.x,s.y+h[x],s.z)):(l.up.set(0,c[x],0),l.position.set(s.x,s.y,s.z),l.lookAt(s.x,s.y,s.z+h[x]));let y=this._cubeSize;uo(i,_*y,x>2?y:0,y,y),f.setRenderTarget(i),m&&f.render(v,l),f.render(t,l)}f.toneMapping=d,f.autoClear=u,t.background=E}_textureToCubeUV(t,e){let n=this._renderer,i=t.mapping===Li||t.mapping===mr;i?(this._cubemapMaterial===null&&(this._cubemapMaterial=x_()),this._cubemapMaterial.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=__());let s=i?this._cubemapMaterial:this._equirectMaterial,a=this._lodMeshes[0];a.material=s;let o=s.uniforms;o.envMap.value=t;let l=this._cubeSize;uo(e,0,0,3*l,2*l),n.setRenderTarget(e),n.render(a,Vc)}_applyPMREM(t){let e=this._renderer,n=e.autoClear;e.autoClear=!1;let i=this._lodMeshes.length;for(let s=1;s<i;s++)this._applyGGXFilter(t,s-1,s);e.autoClear=n}_applyGGXFilter(t,e,n){let i=this._renderer,s=this._pingPongRenderTarget,a=this._ggxMaterial,o=this._lodMeshes[n];o.material=a;let l=a.uniforms,c=n/(this._lodMeshes.length-1),h=e/(this._lodMeshes.length-1),f=Math.sqrt(c*c-h*h),u=c*1.25,d=f*u,{_lodMax:p}=this,v=this._sizeLods[n],g=3*v*(n>p-fo?n-p+fo:0),m=4*(this._cubeSize-v);l.envMap.value=t.texture,l.roughness.value=d,l.mipInt.value=p-e,uo(s,g,m,3*v,2*v),i.setRenderTarget(s),i.render(o,Vc),l.envMap.value=s.texture,l.roughness.value=0,l.mipInt.value=p-n,uo(t,g,m,3*v,2*v),i.setRenderTarget(t),i.render(o,Vc)}_blur(t,e,n,i){let s=this._pingPongRenderTarget,a=Math.min(i,Math.PI)/Math.SQRT2;this._blurPass(t,s,e,n,a),this._blurPass(s,t,n,n,a)}_blurPass(t,e,n,i,s){let a=this._renderer,o=this._blurMaterial,l=this._lodMeshes[i];l.material=o;let c=o.uniforms;c.envMap.value=t.texture,c.sigma.value=s,c.mipInt.value=this._lodMax-n;let h=this._sizeLods[i],f=3*h*(i>this._lodMax-fo?i-this._lodMax+fo:0),u=4*(this._cubeSize-h);uo(e,f,u,3*h,2*h),a.setRenderTarget(e),a.render(l,Vc)}};function VS(r){let t=[],e=[],n=r,i=r-fo+1+zS;for(let s=0;s<i;s++){let a=Math.pow(2,n);t.push(a);let o=1/(a-2),l=-o,c=1+o,h=[l,l,c,l,c,c,l,l,c,c,l,c],f=6,u=6,d=3,p=new Float32Array(d*u*f),v=new Float32Array(d*u*f);for(let m=0;m<f;m++){let E=m%3*2/3-1,x=m>2?0:-1,_=[E,x,0,E+2/3,x,0,E+2/3,x+1,0,E,x,0,E+2/3,x+1,0,E,x+1,0];p.set(_,d*u*m);for(let y=0;y<u;y++){let S=h[y*2]*2-1,w=h[y*2+1]*2-1;m===0?zs.set(1,w,S):m===1?zs.set(-S,1,-w):m===2?zs.set(-S,w,1):m===3?zs.set(-1,w,-S):m===4?zs.set(-S,-1,w):zs.set(S,w,-1),zs.toArray(v,(m*u+y)*d)}}let g=new Dt;g.setAttribute("position",new ae(p,d)),g.setAttribute("outputDirection",new ae(v,d)),e.push(new ne(g,null)),n>fo&&n--}return{lodMeshes:e,sizeLods:t}}function g_(r,t,e){let n=new Ie(r,t,e);return n.texture.mapping=Ns,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function uo(r,t,e,n,i){r.viewport.set(t,e,n,i),r.scissor.set(t,e,n,i)}function WS(r,t,e){return new Te({name:"PMREMGGXConvolution",defines:{GGX_SAMPLES:kS,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/e,CUBEUV_MAX_MIP:`${r}.0`},uniforms:{envMap:{value:null},roughness:{value:0},mipInt:{value:0}},vertexShader:Cf(),fragmentShader:`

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
		`,blending:ni,depthTest:!1,depthWrite:!1})}function XS(r,t,e){return new Te({name:"SphericalGaussianBlur",defines:{SAMPLES:HS,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/e,CUBEUV_MAX_MIP:`${r}.0`},uniforms:{envMap:{value:null},sigma:{value:0},mipInt:{value:0}},vertexShader:Cf(),fragmentShader:`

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
		`,blending:ni,depthTest:!1,depthWrite:!1})}function __(){return new Te({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:Cf(),fragmentShader:`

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
		`,blending:ni,depthTest:!1,depthWrite:!1})}function x_(){return new Te({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Cf(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:ni,depthTest:!1,depthWrite:!1})}function Cf(){return`

		precision mediump float;
		precision mediump int;

		attribute vec3 outputDirection;

		varying vec3 vOutputDirection;

		void main() {

			vOutputDirection = outputDirection;
			gl_Position = vec4( position, 1.0 );

		}
	`}var qc=class extends Ie{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let n={width:t,height:t,depth:1},i=[n,n,n,n,n,n];this.texture=new Or(i),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},i=new Xe(5,5,5),s=new Te({name:"CubemapFromEquirect",uniforms:Bs(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:on,blending:ni});s.uniforms.tEquirect.value=e;let a=new ne(i,s),o=e.minFilter;return e.minFilter===mn&&(e.minFilter=ye),new Jl(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,n=!0,i=!0){let s=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,n,i);t.setRenderTarget(s)}};function qS(r){let t=new WeakMap,e=new WeakMap,n=null;function i(u,d=!1){return u==null?null:d?a(u):s(u)}function s(u){if(u&&u.isTexture){let d=u.mapping;if(d===eo||d===no)if(t.has(u)){let p=t.get(u).texture;return o(p,u.mapping)}else{let p=u.image;if(p&&p.height>0){let v=new qc(p.height);return v.fromEquirectangularTexture(r,u),t.set(u,v),u.addEventListener("dispose",c),o(v.texture,u.mapping)}else return null}}return u}function a(u){if(u&&u.isTexture){let d=u.mapping,p=d===eo||d===no,v=d===Li||d===mr;if(p||v){let g=e.get(u),m=g!==void 0?g.texture.pmremVersion:0;if(u.isRenderTargetTexture&&u.pmremVersion!==m)return n===null&&(n=new Hs(r)),g=p?n.fromEquirectangular(u,g):n.fromCubemap(u,g),g.texture.pmremVersion=u.pmremVersion,e.set(u,g),g.texture;if(g!==void 0)return g.texture;{let E=u.image;return p&&E&&E.height>0||v&&E&&l(E)?(n===null&&(n=new Hs(r)),g=p?n.fromEquirectangular(u):n.fromCubemap(u),g.texture.pmremVersion=u.pmremVersion,e.set(u,g),u.addEventListener("dispose",h),g.texture):null}}}return u}function o(u,d){return d===eo?u.mapping=Li:d===no&&(u.mapping=mr),u}function l(u){let d=0,p=6;for(let v=0;v<p;v++)u[v]!==void 0&&d++;return d===p}function c(u){let d=u.target;d.removeEventListener("dispose",c);let p=t.get(d);p!==void 0&&(t.delete(d),p.dispose())}function h(u){let d=u.target;d.removeEventListener("dispose",h);let p=e.get(d);p!==void 0&&(e.delete(d),p.dispose())}function f(){t=new WeakMap,e=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:i,dispose:f}}function YS(r){let t={};function e(n){if(t[n]!==void 0)return t[n];let i=r.getExtension(n);return t[n]=i,i}return{has:function(n){return e(n)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(n){let i=e(n);return i===null&&Gi("WebGLRenderer: "+n+" extension not supported."),i}}}function ZS(r,t,e,n){let i={},s=new WeakMap;function a(f){let u=f.target;u.index!==null&&t.remove(u.index);for(let p in u.attributes)t.remove(u.attributes[p]);u.removeEventListener("dispose",a),delete i[u.id];let d=s.get(u);d&&(t.remove(d),s.delete(u)),n.releaseStatesOfGeometry(u),u.isInstancedBufferGeometry===!0&&delete u._maxInstanceCount,e.memory.geometries--}function o(f,u){return i[u.id]===!0||(u.addEventListener("dispose",a),i[u.id]=!0,e.memory.geometries++),u}function l(f){let u=f.attributes;for(let d in u)t.update(u[d],r.ARRAY_BUFFER)}function c(f){let u=[],d=f.index,p=f.attributes.position,v=0;if(p===void 0)return;if(d!==null){let E=d.array;v=d.version;for(let x=0,_=E.length;x<_;x+=3){let y=E[x+0],S=E[x+1],w=E[x+2];u.push(y,S,S,w,w,y)}}else{let E=p.array;v=p.version;for(let x=0,_=E.length/3-1;x<_;x+=3){let y=x+0,S=x+1,w=x+2;u.push(y,S,S,w,w,y)}}let g=new(p.count>=65535?Aa:Ta)(u,1);g.version=v;let m=s.get(f);m&&t.remove(m),s.set(f,g)}function h(f){let u=s.get(f);if(u){let d=f.index;d!==null&&u.version<d.version&&c(f)}else c(f);return s.get(f)}return{get:o,update:l,getWireframeAttribute:h}}function $S(r,t,e){let n;function i(f){n=f}let s,a;function o(f){s=f.type,a=f.bytesPerElement}function l(f,u){r.drawElements(n,u,s,f*a),e.update(u,n,1)}function c(f,u,d){d!==0&&(r.drawElementsInstanced(n,u,s,f*a,d),e.update(u,n,d))}function h(f,u,d){if(d===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,u,0,s,f,0,d);let v=0;for(let g=0;g<d;g++)v+=u[g];e.update(v,n,1)}this.setMode=i,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function JS(r){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function n(s,a,o){switch(e.calls++,a){case r.TRIANGLES:e.triangles+=o*(s/3);break;case r.LINES:e.lines+=o*(s/2);break;case r.LINE_STRIP:e.lines+=o*(s-1);break;case r.LINE_LOOP:e.lines+=o*s;break;case r.POINTS:e.points+=o*s;break;default:kt("WebGLInfo: Unknown draw mode:",a);break}}function i(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:i,update:n}}function KS(r,t,e){let n=new WeakMap,i=new ce;function s(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,f=h!==void 0?h.length:0,u=n.get(o);if(u===void 0||u.count!==f){let T=function(){w.dispose(),n.delete(o),o.removeEventListener("dispose",T)};u!==void 0&&u.texture.dispose();let d=o.morphAttributes.position!==void 0,p=o.morphAttributes.normal!==void 0,v=o.morphAttributes.color!==void 0,g=o.morphAttributes.position||[],m=o.morphAttributes.normal||[],E=o.morphAttributes.color||[],x=0;d===!0&&(x=1),p===!0&&(x=2),v===!0&&(x=3);let _=o.attributes.position.count*x,y=1;_>t.maxTextureSize&&(y=Math.ceil(_/t.maxTextureSize),_=t.maxTextureSize);let S=new Float32Array(_*y*4*f),w=new cr(S,_,y,f);w.type=en,w.needsUpdate=!0;let b=x*4;for(let P=0;P<f;P++){let D=g[P],U=m[P],O=E[P],N=_*y*4*P;for(let k=0;k<D.count;k++){let J=k*b;d===!0&&(i.fromBufferAttribute(D,k),S[N+J+0]=i.x,S[N+J+1]=i.y,S[N+J+2]=i.z,S[N+J+3]=0),p===!0&&(i.fromBufferAttribute(U,k),S[N+J+4]=i.x,S[N+J+5]=i.y,S[N+J+6]=i.z,S[N+J+7]=0),v===!0&&(i.fromBufferAttribute(O,k),S[N+J+8]=i.x,S[N+J+9]=i.y,S[N+J+10]=i.z,S[N+J+11]=O.itemSize===4?i.w:1)}}u={count:f,texture:w,size:new it(_,y)},n.set(o,u),o.addEventListener("dispose",T)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(r,"morphTexture",a.morphTexture,e);else{let d=0;for(let v=0;v<c.length;v++)d+=c[v];let p=o.morphTargetsRelative?1:1-d;l.getUniforms().setValue(r,"morphTargetBaseInfluence",p),l.getUniforms().setValue(r,"morphTargetInfluences",c)}l.getUniforms().setValue(r,"morphTargetsTexture",u.texture,e),l.getUniforms().setValue(r,"morphTargetsTextureSize",u.size)}return{update:s}}function jS(r,t,e,n,i){let s=new WeakMap;function a(c){let h=i.render.frame,f=c.geometry,u=t.get(c,f);if(s.get(u)!==h&&(t.update(u),s.set(u,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),s.get(c)!==h&&(e.update(c.instanceMatrix,r.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,r.ARRAY_BUFFER),s.set(c,h))),c.isSkinnedMesh){let d=c.skeleton;s.get(d)!==h&&(d.update(),s.set(d,h))}return u}function o(){s=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}var QS={[$a]:"LINEAR_TONE_MAPPING",[Ja]:"REINHARD_TONE_MAPPING",[Ka]:"CINEON_TONE_MAPPING",[qr]:"ACES_FILMIC_TONE_MAPPING",[Qa]:"AGX_TONE_MAPPING",[to]:"NEUTRAL_TONE_MAPPING",[ja]:"CUSTOM_TONE_MAPPING"};function tb(r,t,e,n,i,s){let a=new Ie(t,e,{type:r,depthBuffer:i,stencilBuffer:s,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=new Dt;c.setAttribute("position",new ht([-1,3,0,-1,-1,0,3,-1,0],3)),c.setAttribute("uv",new ht([0,2,0,0,2,0],2));let h=new Hr({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),f=new ne(c,h),u=new mi(-1,1,1,-1,0,1),d=null,p=null,v=!1,g,m=null,E=[],x=!1;this.setSize=function(_,y){a.setSize(_,y),o!==null&&o.setSize(_,y),l!==null&&l.setSize(_,y);for(let S=0;S<E.length;S++){let w=E[S];w.setSize&&w.setSize(_,y)}},this.setEffects=function(_){E=_,x=E.length>0&&E[0].isRenderPass===!0;let y=a.width,S=a.height;E.length>0&&o===null&&(o=new Ie(y,S,{type:sn,depthBuffer:!1,stencilBuffer:!1}),l=new Ie(y,S,{type:sn,depthBuffer:!1,stencilBuffer:!1}));for(let w=0;w<E.length;w++){let b=E[w];b.setSize&&b.setSize(y,S)}},this.begin=function(_,y){if(v||_.toneMapping===gi&&E.length===0)return!1;if(m=y,y!==null){let S=y.width,w=y.height;(a.width!==S||a.height!==w)&&this.setSize(S,w)}return x===!1&&_.setRenderTarget(a),g=_.toneMapping,_.toneMapping=gi,!0},this.hasRenderPass=function(){return x},this.end=function(_,y){_.toneMapping=g,v=!0;let S=a,w=o;for(let b=0;b<E.length;b++){let T=E[b];T.enabled!==!1&&(T.render(_,w,S,y),T.needsSwap!==!1&&(S=w,w=w===o?l:o))}if(d!==_.outputColorSpace||p!==_.toneMapping){d=_.outputColorSpace,p=_.toneMapping,h.defines={},se.getTransfer(d)===pe&&(h.defines.SRGB_TRANSFER="");let b=QS[p];b&&(h.defines[b]=""),h.needsUpdate=!0}h.uniforms.tDiffuse.value=S.texture,_.setRenderTarget(m),_.render(f,u),m=null,v=!1},this.isCompositing=function(){return v},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c.dispose(),h.dispose()}}var B_=new We,$p=new Ci(1,1),z_=new cr,H_=new ms,k_=new Or,v_=[],y_=[],M_=new Float32Array(16),S_=new Float32Array(9),b_=new Float32Array(4);function mo(r,t,e){let n=r[0];if(n<=0||n>0)return r;let i=t*e,s=v_[i];if(s===void 0&&(s=new Float32Array(i),v_[i]=s),t!==0){n.toArray(s,0);for(let a=1,o=0;a!==t;++a)o+=e,r[a].toArray(s,o)}return s}function cn(r,t){if(r.length!==t.length)return!1;for(let e=0,n=r.length;e<n;e++)if(r[e]!==t[e])return!1;return!0}function hn(r,t){for(let e=0,n=t.length;e<n;e++)r[e]=t[e]}function Pf(r,t){let e=y_[t];e===void 0&&(e=new Int32Array(t),y_[t]=e);for(let n=0;n!==t;++n)e[n]=r.allocateTextureUnit();return e}function eb(r,t){let e=this.cache;e[0]!==t&&(r.uniform1f(this.addr,t),e[0]=t)}function nb(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(r.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(cn(e,t))return;r.uniform2fv(this.addr,t),hn(e,t)}}function ib(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(r.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(r.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(cn(e,t))return;r.uniform3fv(this.addr,t),hn(e,t)}}function rb(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(r.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(cn(e,t))return;r.uniform4fv(this.addr,t),hn(e,t)}}function sb(r,t){let e=this.cache,n=t.elements;if(n===void 0){if(cn(e,t))return;r.uniformMatrix2fv(this.addr,!1,t),hn(e,t)}else{if(cn(e,n))return;b_.set(n),r.uniformMatrix2fv(this.addr,!1,b_),hn(e,n)}}function ab(r,t){let e=this.cache,n=t.elements;if(n===void 0){if(cn(e,t))return;r.uniformMatrix3fv(this.addr,!1,t),hn(e,t)}else{if(cn(e,n))return;S_.set(n),r.uniformMatrix3fv(this.addr,!1,S_),hn(e,n)}}function ob(r,t){let e=this.cache,n=t.elements;if(n===void 0){if(cn(e,t))return;r.uniformMatrix4fv(this.addr,!1,t),hn(e,t)}else{if(cn(e,n))return;M_.set(n),r.uniformMatrix4fv(this.addr,!1,M_),hn(e,n)}}function lb(r,t){let e=this.cache;e[0]!==t&&(r.uniform1i(this.addr,t),e[0]=t)}function cb(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(r.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(cn(e,t))return;r.uniform2iv(this.addr,t),hn(e,t)}}function hb(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(r.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(cn(e,t))return;r.uniform3iv(this.addr,t),hn(e,t)}}function ub(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(r.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(cn(e,t))return;r.uniform4iv(this.addr,t),hn(e,t)}}function fb(r,t){let e=this.cache;e[0]!==t&&(r.uniform1ui(this.addr,t),e[0]=t)}function db(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(r.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(cn(e,t))return;r.uniform2uiv(this.addr,t),hn(e,t)}}function pb(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(r.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(cn(e,t))return;r.uniform3uiv(this.addr,t),hn(e,t)}}function mb(r,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(r.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(cn(e,t))return;r.uniform4uiv(this.addr,t),hn(e,t)}}function gb(r,t,e){let n=this.cache,i=e.allocateTextureUnit();n[0]!==i&&(r.uniform1i(this.addr,i),n[0]=i);let s;this.type===r.SAMPLER_2D_SHADOW?($p.compareFunction=e.isReversedDepthBuffer()?kc:Hc,s=$p):s=B_,e.setTexture2D(t||s,i)}function _b(r,t,e){let n=this.cache,i=e.allocateTextureUnit();n[0]!==i&&(r.uniform1i(this.addr,i),n[0]=i),e.setTexture3D(t||H_,i)}function xb(r,t,e){let n=this.cache,i=e.allocateTextureUnit();n[0]!==i&&(r.uniform1i(this.addr,i),n[0]=i),e.setTextureCube(t||k_,i)}function vb(r,t,e){let n=this.cache,i=e.allocateTextureUnit();n[0]!==i&&(r.uniform1i(this.addr,i),n[0]=i),e.setTexture2DArray(t||z_,i)}function yb(r){switch(r){case 5126:return eb;case 35664:return nb;case 35665:return ib;case 35666:return rb;case 35674:return sb;case 35675:return ab;case 35676:return ob;case 5124:case 35670:return lb;case 35667:case 35671:return cb;case 35668:case 35672:return hb;case 35669:case 35673:return ub;case 5125:return fb;case 36294:return db;case 36295:return pb;case 36296:return mb;case 35678:case 36198:case 36298:case 36306:case 35682:return gb;case 35679:case 36299:case 36307:return _b;case 35680:case 36300:case 36308:case 36293:return xb;case 36289:case 36303:case 36311:case 36292:return vb}}function Mb(r,t){r.uniform1fv(this.addr,t)}function Sb(r,t){let e=mo(t,this.size,2);r.uniform2fv(this.addr,e)}function bb(r,t){let e=mo(t,this.size,3);r.uniform3fv(this.addr,e)}function Eb(r,t){let e=mo(t,this.size,4);r.uniform4fv(this.addr,e)}function wb(r,t){let e=mo(t,this.size,4);r.uniformMatrix2fv(this.addr,!1,e)}function Tb(r,t){let e=mo(t,this.size,9);r.uniformMatrix3fv(this.addr,!1,e)}function Ab(r,t){let e=mo(t,this.size,16);r.uniformMatrix4fv(this.addr,!1,e)}function Rb(r,t){r.uniform1iv(this.addr,t)}function Cb(r,t){r.uniform2iv(this.addr,t)}function Pb(r,t){r.uniform3iv(this.addr,t)}function Ib(r,t){r.uniform4iv(this.addr,t)}function Lb(r,t){r.uniform1uiv(this.addr,t)}function Db(r,t){r.uniform2uiv(this.addr,t)}function Nb(r,t){r.uniform3uiv(this.addr,t)}function Fb(r,t){r.uniform4uiv(this.addr,t)}function Ub(r,t,e){let n=this.cache,i=t.length,s=Pf(e,i);cn(n,s)||(r.uniform1iv(this.addr,s),hn(n,s));let a;this.type===r.SAMPLER_2D_SHADOW?a=$p:a=B_;for(let o=0;o!==i;++o)e.setTexture2D(t[o]||a,s[o])}function Ob(r,t,e){let n=this.cache,i=t.length,s=Pf(e,i);cn(n,s)||(r.uniform1iv(this.addr,s),hn(n,s));for(let a=0;a!==i;++a)e.setTexture3D(t[a]||H_,s[a])}function Bb(r,t,e){let n=this.cache,i=t.length,s=Pf(e,i);cn(n,s)||(r.uniform1iv(this.addr,s),hn(n,s));for(let a=0;a!==i;++a)e.setTextureCube(t[a]||k_,s[a])}function zb(r,t,e){let n=this.cache,i=t.length,s=Pf(e,i);cn(n,s)||(r.uniform1iv(this.addr,s),hn(n,s));for(let a=0;a!==i;++a)e.setTexture2DArray(t[a]||z_,s[a])}function Hb(r){switch(r){case 5126:return Mb;case 35664:return Sb;case 35665:return bb;case 35666:return Eb;case 35674:return wb;case 35675:return Tb;case 35676:return Ab;case 5124:case 35670:return Rb;case 35667:case 35671:return Cb;case 35668:case 35672:return Pb;case 35669:case 35673:return Ib;case 5125:return Lb;case 36294:return Db;case 36295:return Nb;case 36296:return Fb;case 35678:case 36198:case 36298:case 36306:case 35682:return Ub;case 35679:case 36299:case 36307:return Ob;case 35680:case 36300:case 36308:case 36293:return Bb;case 36289:case 36303:case 36311:case 36292:return zb}}var Jp=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.setValue=yb(e.type)}},Kp=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=Hb(e.type)}},jp=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){let i=this.seq;for(let s=0,a=i.length;s!==a;++s){let o=i[s];o.setValue(t,e[o.id],n)}}},Yp=/(\w+)(\])?(\[|\.)?/g;function E_(r,t){r.seq.push(t),r.map[t.id]=t}function kb(r,t,e){let n=r.name,i=n.length;for(Yp.lastIndex=0;;){let s=Yp.exec(n),a=Yp.lastIndex,o=s[1],l=s[2]==="]",c=s[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===i){E_(e,c===void 0?new Jp(o,r,t):new Kp(o,r,t));break}else{let f=e.map[o];f===void 0&&(f=new jp(o),E_(e,f)),e=f}}}var po=class{constructor(t,e){this.seq=[],this.map={};let n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<n;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);kb(o,l,this)}let i=[],s=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?i.push(a):s.push(a);i.length>0&&(this.seq=i.concat(s))}setValue(t,e,n,i){let s=this.map[e];s!==void 0&&s.setValue(t,n,i)}setOptional(t,e,n){let i=e[n];i!==void 0&&this.setValue(t,n,i)}static upload(t,e,n,i){for(let s=0,a=e.length;s!==a;++s){let o=e[s],l=n[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,i)}}static seqWithValue(t,e){let n=[];for(let i=0,s=t.length;i!==s;++i){let a=t[i];a.id in e&&n.push(a)}return n}};function w_(r,t,e){let n=r.createShader(t);return r.shaderSource(n,e),r.compileShader(n),n}var Gb=37297,Vb=0;function Wb(r,t){let e=r.split(`
`),n=[],i=Math.max(t-6,0),s=Math.min(t+6,e.length);for(let a=i;a<s;a++){let o=a+1;n.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return n.join(`
`)}var T_=new Qt;function Xb(r){se._getMatrix(T_,se.workingColorSpace,r);let t=`mat3( ${T_.elements.map(e=>e.toFixed(4))} )`;switch(se.getTransfer(r)){case Ma:return[t,"LinearTransferOETF"];case pe:return[t,"sRGBTransferOETF"];default:return Tt("WebGLProgram: Unsupported color space: ",r),[t,"LinearTransferOETF"]}}function A_(r,t,e){let n=r.getShaderParameter(t,r.COMPILE_STATUS),s=(r.getShaderInfoLog(t)||"").trim();if(n&&s==="")return"";let a=/ERROR: 0:(\d+)/.exec(s);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+s+`

`+Wb(r.getShaderSource(t),o)}else return s}function qb(r,t){let e=Xb(t);return[`vec4 ${r}( vec4 value ) {`,`	return ${e[1]}( vec4( value.rgb * ${e[0]}, value.a ) );`,"}"].join(`
`)}var Yb={[$a]:"Linear",[Ja]:"Reinhard",[Ka]:"Cineon",[qr]:"ACESFilmic",[Qa]:"AgX",[to]:"Neutral",[ja]:"Custom"};function Zb(r,t){let e=Yb[t];return e===void 0?(Tt("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+r+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+r+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var Rf=new I;function $b(){se.getLuminanceCoefficients(Rf);let r=Rf.x.toFixed(4),t=Rf.y.toFixed(4),e=Rf.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${r}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Jb(r){return[r.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",r.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Xc).join(`
`)}function Kb(r){let t=[];for(let e in r){let n=r[e];n!==!1&&t.push("#define "+e+" "+n)}return t.join(`
`)}function jb(r,t){let e={},n=r.getProgramParameter(t,r.ACTIVE_ATTRIBUTES);for(let i=0;i<n;i++){let s=r.getActiveAttrib(t,i),a=s.name,o=1;s.type===r.FLOAT_MAT2&&(o=2),s.type===r.FLOAT_MAT3&&(o=3),s.type===r.FLOAT_MAT4&&(o=4),e[a]={type:s.type,location:r.getAttribLocation(t,a),locationSize:o}}return e}function Xc(r){return r!==""}function R_(r,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return r.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows)}function C_(r,t){return r.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var Qb=/^[ \t]*#include +<([\w\d./]+)>/gm;function Qp(r){return r.replace(Qb,eE)}var tE=new Map;function eE(r,t){let e=Yt[t];if(e===void 0){let n=tE.get(t);if(n!==void 0)e=Yt[n],Tt('WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',t,n);else throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">")}return Qp(e)}var nE=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function P_(r){return r.replace(nE,iE)}function iE(r,t,e,n){let i="";for(let s=parseInt(t);s<parseInt(e);s++)i+=n.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return i}function I_(r){let t=`precision ${r.precision} float;
	precision ${r.precision} int;
	precision ${r.precision} sampler2D;
	precision ${r.precision} samplerCube;
	precision ${r.precision} sampler3D;
	precision ${r.precision} sampler2DArray;
	precision ${r.precision} sampler2DShadow;
	precision ${r.precision} samplerCubeShadow;
	precision ${r.precision} sampler2DArrayShadow;
	precision ${r.precision} isampler2D;
	precision ${r.precision} isampler3D;
	precision ${r.precision} isamplerCube;
	precision ${r.precision} isampler2DArray;
	precision ${r.precision} usampler2D;
	precision ${r.precision} usampler3D;
	precision ${r.precision} usamplerCube;
	precision ${r.precision} usampler2DArray;
	`;return r.precision==="highp"?t+=`
#define HIGH_PRECISION`:r.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:r.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var rE={[Vr]:"SHADOWMAP_TYPE_PCF",[Ls]:"SHADOWMAP_TYPE_VSM"};function sE(r){return rE[r.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var aE={[Li]:"ENVMAP_TYPE_CUBE",[mr]:"ENVMAP_TYPE_CUBE",[Ns]:"ENVMAP_TYPE_CUBE_UV"};function oE(r){return r.envMap===!1?"ENVMAP_TYPE_CUBE":aE[r.envMapMode]||"ENVMAP_TYPE_CUBE"}var lE={[mr]:"ENVMAP_MODE_REFRACTION"};function cE(r){return r.envMap===!1?"ENVMAP_MODE_REFLECTION":lE[r.envMapMode]||"ENVMAP_MODE_REFLECTION"}var hE={[Za]:"ENVMAP_BLENDING_MULTIPLY",[gp]:"ENVMAP_BLENDING_MIX",[_p]:"ENVMAP_BLENDING_ADD"};function uE(r){return r.envMap===!1?"ENVMAP_BLENDING_NONE":hE[r.combine]||"ENVMAP_BLENDING_NONE"}function fE(r){let t=r.envMapCubeUVHeight;if(t===null)return null;let e=Math.log2(t)-2,n=1/t;return{texelWidth:1/(3*Math.max(Math.pow(2,e),112)),texelHeight:n,maxMip:e}}function dE(r,t,e,n){let i=r.getContext(),s=e.defines,a=e.vertexShader,o=e.fragmentShader,l=sE(e),c=oE(e),h=cE(e),f=uE(e),u=fE(e),d=Jb(e),p=Kb(s),v=i.createProgram(),g,m,E=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(g=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p].filter(Xc).join(`
`),g.length>0&&(g+=`
`),m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p].filter(Xc).join(`
`),m.length>0&&(m+=`
`)):(g=[I_(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Xc).join(`
`),m=[I_(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+f:"",u?"#define CUBEUV_TEXEL_WIDTH "+u.texelWidth:"",u?"#define CUBEUV_TEXEL_HEIGHT "+u.texelHeight:"",u?"#define CUBEUV_MAX_MIP "+u.maxMip+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.numLightProbeGrids>0?"#define USE_LIGHT_PROBES_GRID":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==gi?"#define TONE_MAPPING":"",e.toneMapping!==gi?Yt.tonemapping_pars_fragment:"",e.toneMapping!==gi?Zb("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",Yt.colorspace_pars_fragment,qb("linearToOutputTexel",e.outputColorSpace),$b(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Xc).join(`
`)),a=Qp(a),a=R_(a,e),a=C_(a,e),o=Qp(o),o=R_(o,e),o=C_(o,e),a=P_(a),o=P_(o),e.isRawShaderMaterial!==!0&&(E=`#version 300 es
`,g=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+g,m=["#define varying in",e.glslVersion===Ef?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Ef?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let x=E+g+a,_=E+m+o,y=w_(i,i.VERTEX_SHADER,x),S=w_(i,i.FRAGMENT_SHADER,_);i.attachShader(v,y),i.attachShader(v,S),e.index0AttributeName!==void 0?i.bindAttribLocation(v,0,e.index0AttributeName):e.hasPositionAttribute===!0&&i.bindAttribLocation(v,0,"position"),i.linkProgram(v);function w(D){if(r.debug.checkShaderErrors){let U=i.getProgramInfoLog(v)||"",O=i.getShaderInfoLog(y)||"",N=i.getShaderInfoLog(S)||"",k=U.trim(),J=O.trim(),Z=N.trim(),ut=!0,j=!0;if(i.getProgramParameter(v,i.LINK_STATUS)===!1)if(ut=!1,typeof r.debug.onShaderError=="function")r.debug.onShaderError(i,v,y,S);else{let at=A_(i,y,"vertex"),ot=A_(i,S,"fragment");kt("WebGLProgram: Shader Error "+i.getError()+" - VALIDATE_STATUS "+i.getProgramParameter(v,i.VALIDATE_STATUS)+`

Material Name: `+D.name+`
Material Type: `+D.type+`

Program Info Log: `+k+`
`+at+`
`+ot)}else k!==""?Tt("WebGLProgram: Program Info Log:",k):(J===""||Z==="")&&(j=!1);j&&(D.diagnostics={runnable:ut,programLog:k,vertexShader:{log:J,prefix:g},fragmentShader:{log:Z,prefix:m}})}i.deleteShader(y),i.deleteShader(S),b=new po(i,v),T=jb(i,v)}let b;this.getUniforms=function(){return b===void 0&&w(this),b};let T;this.getAttributes=function(){return T===void 0&&w(this),T};let P=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return P===!1&&(P=i.getProgramParameter(v,Gb)),P},this.destroy=function(){n.releaseStatesOfProgram(this),i.deleteProgram(v),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=Vb++,this.cacheKey=t,this.usedTimes=1,this.program=v,this.vertexShader=y,this.fragmentShader=S,this}var pE=0,tm=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,n){let i=this._getShaderCacheForMaterial(t);return i.has(e)===!1&&(i.add(e),e.usedTimes++),i.has(n)===!1&&(i.add(n),n.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let n of e)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,n=e.get(t);return n===void 0&&(n=new Set,e.set(t,n)),n}_getShaderStage(t){let e=this.shaderCache,n=e.get(t);return n===void 0&&(n=new em(t),e.set(t,n)),n}},em=class{constructor(t){this.id=pE++,this.code=t,this.usedTimes=0}};function mE(r){return r===_r||r===co||r===ho}function gE(r,t,e,n,i,s){let a=new gs,o=new tm,l=new Set,c=[],h=new Map,f=n.logarithmicDepthBuffer,u=n.precision,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function p(b){return l.add(b),b===0?"uv":`uv${b}`}function v(b,T,P,D,U,O){let N=D.fog,k=U.geometry,J=b.isMeshStandardMaterial||b.isMeshLambertMaterial||b.isMeshPhongMaterial?D.environment:null,Z=b.isMeshStandardMaterial||b.isMeshLambertMaterial&&!b.envMap||b.isMeshPhongMaterial&&!b.envMap,ut=t.get(b.envMap||J,Z),j=ut&&ut.mapping===Ns?ut.image.height:null,at=d[b.type];b.precision!==null&&(u=n.getMaxPrecision(b.precision),u!==b.precision&&Tt("WebGLProgram.getParameters:",b.precision,"not supported, using",u,"instead."));let ot=k.morphAttributes.position||k.morphAttributes.normal||k.morphAttributes.color,Ht=ot!==void 0?ot.length:0,Ft=0;k.morphAttributes.position!==void 0&&(Ft=1),k.morphAttributes.normal!==void 0&&(Ft=2),k.morphAttributes.color!==void 0&&(Ft=3);let fe,te,jt,tt;if(at){let he=Di[at];fe=he.vertexShader,te=he.fragmentShader}else{fe=b.vertexShader,te=b.fragmentShader;let he=o.getVertexShaderStage(b),ie=o.getFragmentShaderStage(b);o.update(b,he,ie),jt=he.id,tt=ie.id}let st=r.getRenderTarget(),Mt=r.state.buffers.depth.getReversed(),Zt=U.isInstancedMesh===!0,Ct=U.isBatchedMesh===!0,$t=!!b.map,ge=!!b.matcap,lt=!!ut,pt=!!b.aoMap,_t=!!b.lightMap,gt=!!b.bumpMap&&b.wireframe===!1,bt=!!b.normalMap,qt=!!b.displacementMap,Wt=!!b.emissiveMap,G=!!b.metalnessMap,X=!!b.roughnessMap,C=b.anisotropy>0,V=b.clearcoat>0,et=b.dispersion>0,A=b.retroreflectivity>0,M=b.iridescence>0,L=b.sheen>0,F=b.transmission>0,z=C&&!!b.anisotropyMap,Q=V&&!!b.clearcoatMap,rt=V&&!!b.clearcoatNormalMap,W=V&&!!b.clearcoatRoughnessMap,$=M&&!!b.iridescenceMap,dt=M&&!!b.iridescenceThicknessMap,Et=L&&!!b.sheenColorMap,mt=L&&!!b.sheenRoughnessMap,xt=!!b.specularMap,wt=!!b.specularColorMap,It=!!b.specularIntensityMap,Xt=F&&!!b.transmissionMap,B=F&&!!b.thicknessMap,vt=!!b.gradientMap,nt=!!b.alphaMap,yt=b.alphaTest>0,St=!!b.alphaHash,ft=!!b.extensions,Lt=gi;b.toneMapped&&(st===null||st.isXRRenderTarget===!0)&&(Lt=r.toneMapping);let Ot={shaderID:at,shaderType:b.type,shaderName:b.name,vertexShader:fe,fragmentShader:te,defines:b.defines,customVertexShaderID:jt,customFragmentShaderID:tt,isRawShaderMaterial:b.isRawShaderMaterial===!0,glslVersion:b.glslVersion,precision:u,batching:Ct,batchingColor:Ct&&U._colorsTexture!==null,instancing:Zt,instancingColor:Zt&&U.instanceColor!==null,instancingMorph:Zt&&U.morphTexture!==null,outputColorSpace:st===null?r.outputColorSpace:st.isXRRenderTarget===!0?st.texture.colorSpace:se.workingColorSpace,alphaToCoverage:!!b.alphaToCoverage,map:$t,matcap:ge,envMap:lt,envMapMode:lt&&ut.mapping,envMapCubeUVHeight:j,aoMap:pt,lightMap:_t,bumpMap:gt,normalMap:bt,displacementMap:qt,emissiveMap:Wt,normalMapObjectSpace:bt&&b.normalMapType===bp,normalMapTangentSpace:bt&&b.normalMapType===Yi,packedNormalMap:bt&&b.normalMapType===Yi&&mE(b.normalMap.format),metalnessMap:G,roughnessMap:X,anisotropy:C,anisotropyMap:z,clearcoat:V,clearcoatMap:Q,clearcoatNormalMap:rt,clearcoatRoughnessMap:W,dispersion:et,retroreflection:A,iridescence:M,iridescenceMap:$,iridescenceThicknessMap:dt,sheen:L,sheenColorMap:Et,sheenRoughnessMap:mt,specularMap:xt,specularColorMap:wt,specularIntensityMap:It,transmission:F,transmissionMap:Xt,thicknessMap:B,gradientMap:vt,opaque:b.transparent===!1&&b.blending===Ds&&b.alphaToCoverage===!1,alphaMap:nt,alphaTest:yt,alphaHash:St,combine:b.combine,mapUv:$t&&p(b.map.channel),aoMapUv:pt&&p(b.aoMap.channel),lightMapUv:_t&&p(b.lightMap.channel),bumpMapUv:gt&&p(b.bumpMap.channel),normalMapUv:bt&&p(b.normalMap.channel),displacementMapUv:qt&&p(b.displacementMap.channel),emissiveMapUv:Wt&&p(b.emissiveMap.channel),metalnessMapUv:G&&p(b.metalnessMap.channel),roughnessMapUv:X&&p(b.roughnessMap.channel),anisotropyMapUv:z&&p(b.anisotropyMap.channel),clearcoatMapUv:Q&&p(b.clearcoatMap.channel),clearcoatNormalMapUv:rt&&p(b.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:W&&p(b.clearcoatRoughnessMap.channel),iridescenceMapUv:$&&p(b.iridescenceMap.channel),iridescenceThicknessMapUv:dt&&p(b.iridescenceThicknessMap.channel),sheenColorMapUv:Et&&p(b.sheenColorMap.channel),sheenRoughnessMapUv:mt&&p(b.sheenRoughnessMap.channel),specularMapUv:xt&&p(b.specularMap.channel),specularColorMapUv:wt&&p(b.specularColorMap.channel),specularIntensityMapUv:It&&p(b.specularIntensityMap.channel),transmissionMapUv:Xt&&p(b.transmissionMap.channel),thicknessMapUv:B&&p(b.thicknessMap.channel),alphaMapUv:nt&&p(b.alphaMap.channel),vertexTangents:!!k.attributes.tangent&&(bt||C),vertexNormals:!!k.attributes.normal,vertexColors:b.vertexColors,vertexAlphas:b.vertexColors===!0&&!!k.attributes.color&&k.attributes.color.itemSize===4,pointsUvs:U.isPoints===!0&&!!k.attributes.uv&&($t||nt),fog:!!N,useFog:b.fog===!0,fogExp2:!!N&&N.isFogExp2,flatShading:b.wireframe===!1&&(b.flatShading===!0||k.attributes.normal===void 0&&bt===!1&&(b.isMeshLambertMaterial||b.isMeshPhongMaterial||b.isMeshStandardMaterial||b.isMeshPhysicalMaterial)),sizeAttenuation:b.sizeAttenuation===!0,logarithmicDepthBuffer:f,reversedDepthBuffer:Mt,skinning:U.isSkinnedMesh===!0,hasPositionAttribute:k.attributes.position!==void 0,morphTargets:k.morphAttributes.position!==void 0,morphNormals:k.morphAttributes.normal!==void 0,morphColors:k.morphAttributes.color!==void 0,morphTargetsCount:Ht,morphTextureStride:Ft,numSunLights:T.sun.length,numDirLights:T.directional.length,numPointLights:T.point.length,numSpotLights:T.spot.length,numSpotLightMaps:T.spotLightMap.length,numRectAreaLights:T.rectArea.length,numHemiLights:T.hemi.length,numSunLightShadows:T.sunShadowMap.length,numDirLightShadows:T.directionalShadowMap.length,numPointLightShadows:T.pointShadowMap.length,numSpotLightShadows:T.spotShadowMap.length,numSpotLightShadowsWithMaps:T.numSpotLightShadowsWithMaps,numLightProbes:T.numLightProbes,numLightProbeGrids:O.length,numClippingPlanes:s.numPlanes,numClipIntersection:s.numIntersection,dithering:b.dithering,shadowMapEnabled:r.shadowMap.enabled&&P.length>0,shadowMapType:r.shadowMap.type,toneMapping:Lt,decodeVideoTexture:$t&&b.map.isVideoTexture===!0&&se.getTransfer(b.map.colorSpace)===pe,decodeVideoTextureEmissive:Wt&&b.emissiveMap.isVideoTexture===!0&&se.getTransfer(b.emissiveMap.colorSpace)===pe,premultipliedAlpha:b.premultipliedAlpha,doubleSided:b.side===Ii,flipSided:b.side===on,useDepthPacking:b.depthPacking>=0,depthPacking:b.depthPacking||0,index0AttributeName:b.index0AttributeName,extensionClipCullDistance:ft&&b.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(ft&&b.extensions.multiDraw===!0||Ct)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:b.customProgramCacheKey()};return Ot.vertexUv1s=l.has(1),Ot.vertexUv2s=l.has(2),Ot.vertexUv3s=l.has(3),l.clear(),Ot}function g(b){let T=[];if(b.shaderID?T.push(b.shaderID):(T.push(b.customVertexShaderID),T.push(b.customFragmentShaderID)),b.defines!==void 0)for(let P in b.defines)T.push(P),T.push(b.defines[P]);return b.isRawShaderMaterial===!1&&(m(T,b),E(T,b),T.push(r.outputColorSpace)),T.push(b.customProgramCacheKey),T.join()}function m(b,T){b.push(T.precision),b.push(T.outputColorSpace),b.push(T.envMapMode),b.push(T.envMapCubeUVHeight),b.push(T.mapUv),b.push(T.alphaMapUv),b.push(T.lightMapUv),b.push(T.aoMapUv),b.push(T.bumpMapUv),b.push(T.normalMapUv),b.push(T.displacementMapUv),b.push(T.emissiveMapUv),b.push(T.metalnessMapUv),b.push(T.roughnessMapUv),b.push(T.anisotropyMapUv),b.push(T.clearcoatMapUv),b.push(T.clearcoatNormalMapUv),b.push(T.clearcoatRoughnessMapUv),b.push(T.iridescenceMapUv),b.push(T.iridescenceThicknessMapUv),b.push(T.sheenColorMapUv),b.push(T.sheenRoughnessMapUv),b.push(T.specularMapUv),b.push(T.specularColorMapUv),b.push(T.specularIntensityMapUv),b.push(T.transmissionMapUv),b.push(T.thicknessMapUv),b.push(T.combine),b.push(T.fogExp2),b.push(T.sizeAttenuation),b.push(T.morphTargetsCount),b.push(T.morphAttributeCount),b.push(T.numSunLights),b.push(T.numDirLights),b.push(T.numPointLights),b.push(T.numSpotLights),b.push(T.numSpotLightMaps),b.push(T.numHemiLights),b.push(T.numRectAreaLights),b.push(T.numSunLightShadows),b.push(T.numDirLightShadows),b.push(T.numPointLightShadows),b.push(T.numSpotLightShadows),b.push(T.numSpotLightShadowsWithMaps),b.push(T.numLightProbes),b.push(T.shadowMapType),b.push(T.toneMapping),b.push(T.numClippingPlanes),b.push(T.numClipIntersection),b.push(T.depthPacking)}function E(b,T){a.disableAll(),T.instancing&&a.enable(0),T.instancingColor&&a.enable(1),T.instancingMorph&&a.enable(2),T.matcap&&a.enable(3),T.envMap&&a.enable(4),T.normalMapObjectSpace&&a.enable(5),T.normalMapTangentSpace&&a.enable(6),T.clearcoat&&a.enable(7),T.iridescence&&a.enable(8),T.alphaTest&&a.enable(9),T.vertexColors&&a.enable(10),T.vertexAlphas&&a.enable(11),T.vertexUv1s&&a.enable(12),T.vertexUv2s&&a.enable(13),T.vertexUv3s&&a.enable(14),T.vertexTangents&&a.enable(15),T.anisotropy&&a.enable(16),T.alphaHash&&a.enable(17),T.batching&&a.enable(18),T.dispersion&&a.enable(19),T.retroreflection&&a.enable(24),T.batchingColor&&a.enable(20),T.gradientMap&&a.enable(21),T.packedNormalMap&&a.enable(22),T.vertexNormals&&a.enable(23),b.push(a.mask),a.disableAll(),T.fog&&a.enable(0),T.useFog&&a.enable(1),T.flatShading&&a.enable(2),T.logarithmicDepthBuffer&&a.enable(3),T.reversedDepthBuffer&&a.enable(4),T.skinning&&a.enable(5),T.morphTargets&&a.enable(6),T.morphNormals&&a.enable(7),T.morphColors&&a.enable(8),T.premultipliedAlpha&&a.enable(9),T.shadowMapEnabled&&a.enable(10),T.doubleSided&&a.enable(11),T.flipSided&&a.enable(12),T.useDepthPacking&&a.enable(13),T.dithering&&a.enable(14),T.transmission&&a.enable(15),T.sheen&&a.enable(16),T.opaque&&a.enable(17),T.pointsUvs&&a.enable(18),T.decodeVideoTexture&&a.enable(19),T.decodeVideoTextureEmissive&&a.enable(20),T.alphaToCoverage&&a.enable(21),T.numLightProbeGrids>0&&a.enable(22),T.hasPositionAttribute&&a.enable(23),b.push(a.mask)}function x(b){let T=d[b.type],P;if(T){let D=Di[T];P=Zi.clone(D.uniforms)}else P=b.uniforms;return P}function _(b,T){let P=h.get(T);return P!==void 0?++P.usedTimes:(P=new dE(r,T,b,i),c.push(P),h.set(T,P)),P}function y(b){if(--b.usedTimes===0){let T=c.indexOf(b);c[T]=c[c.length-1],c.pop(),h.delete(b.cacheKey),b.destroy()}}function S(b){o.remove(b)}function w(){o.dispose()}return{getParameters:v,getProgramCacheKey:g,getUniforms:x,acquireProgram:_,releaseProgram:y,releaseShaderCache:S,programs:c,dispose:w}}function _E(){let r=new WeakMap;function t(a){return r.has(a)}function e(a){let o=r.get(a);return o===void 0&&(o={},r.set(a,o)),o}function n(a){r.delete(a)}function i(a,o,l){r.get(a)[o]=l}function s(){r=new WeakMap}return{has:t,get:e,remove:n,update:i,dispose:s}}function xE(r,t){return r.groupOrder!==t.groupOrder?r.groupOrder-t.groupOrder:r.renderOrder!==t.renderOrder?r.renderOrder-t.renderOrder:r.material.id!==t.material.id?r.material.id-t.material.id:r.materialVariant!==t.materialVariant?r.materialVariant-t.materialVariant:r.z!==t.z?r.z-t.z:r.id-t.id}function L_(r,t){return r.groupOrder!==t.groupOrder?r.groupOrder-t.groupOrder:r.renderOrder!==t.renderOrder?r.renderOrder-t.renderOrder:r.z!==t.z?t.z-r.z:r.id-t.id}function D_(){let r=[],t=0,e=[],n=[],i=[];function s(){t=0,e.length=0,n.length=0,i.length=0}function a(u){let d=0;return u.isInstancedMesh&&(d+=2),u.isSkinnedMesh&&(d+=1),d}function o(u,d,p,v,g,m){let E=r[t];return E===void 0?(E={id:u.id,object:u,geometry:d,material:p,materialVariant:a(u),groupOrder:v,renderOrder:u.renderOrder,z:g,group:m},r[t]=E):(E.id=u.id,E.object=u,E.geometry=d,E.material=p,E.materialVariant=a(u),E.groupOrder=v,E.renderOrder=u.renderOrder,E.z=g,E.group=m),t++,E}function l(u,d,p,v,g,m,E){E.reversedDepth===!0&&(g=-g);let x=o(u,d,p,v,g,m);p.transmission>0?n.push(x):p.transparent===!0?i.push(x):e.push(x)}function c(u,d,p,v,g,m){let E=o(u,d,p,v,g,m);p.transmission>0?n.unshift(E):p.transparent===!0?i.unshift(E):e.unshift(E)}function h(u,d){e.length>1&&e.sort(u||xE),n.length>1&&n.sort(d||L_),i.length>1&&i.sort(d||L_)}function f(){for(let u=t,d=r.length;u<d;u++){let p=r[u];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:e,transmissive:n,transparent:i,init:s,push:l,unshift:c,finish:f,sort:h}}function vE(){let r=new WeakMap;function t(n,i){let s=r.get(n),a;return s===void 0?(a=new D_,r.set(n,[a])):i>=s.length?(a=new D_,s.push(a)):a=s[i],a}function e(){r=new WeakMap}return{get:t,dispose:e}}function yE(){let r={};return{get:function(t){if(r[t.id]!==void 0)return r[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new I,color:new ct};break;case"SpotLight":e={position:new I,direction:new I,color:new ct,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new I,color:new ct,distance:0,decay:0};break;case"HemisphereLight":e={direction:new I,skyColor:new ct,groundColor:new ct};break;case"RectAreaLight":e={color:new ct,position:new I,halfWidth:new I,halfHeight:new I};break}return r[t.id]=e,e}}}function ME(){let r={};return{get:function(t){if(r[t.id]!==void 0)return r[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new it};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new it};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new it,shadowCameraNear:1,shadowCameraFar:1e3};break}return r[t.id]=e,e}}}var SE=0;function bE(r,t){return(t.castShadow?2:0)-(r.castShadow?2:0)+(t.map?1:0)-(r.map?1:0)}function EE(r){let t=new yE,e=ME(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)n.probe.push(new I);let i=new I,s=new Gt,a=new Gt;function o(c){let h=0,f=0,u=0;for(let U=0;U<9;U++)n.probe[U].set(0,0,0);let d=0,p=0,v=0,g=0,m=0,E=0,x=0,_=0,y=0,S=0,w=0,b=0,T=0,P=0;c.sort(bE);for(let U=0,O=c.length;U<O;U++){let N=c[U],k=N.color,J=N.intensity,Z=N.distance,ut=null;if(N.shadow&&N.shadow.map&&(N.shadow.map.texture.format===_r?ut=N.shadow.map.texture:ut=N.shadow.map.depthTexture||N.shadow.map.texture),N.isAmbientLight)h+=k.r*J,f+=k.g*J,u+=k.b*J;else if(N.isLightProbe){for(let j=0;j<9;j++)n.probe[j].addScaledVector(N.sh.coefficients[j],J);P++}else if(N.isSunLight){let j=t.get(N);if(j.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let at=N.shadow,ot=e.get(N);ot.shadowIntensity=at.intensity,ot.shadowBias=at.bias,ot.shadowNormalBias=at.normalBias,ot.shadowRadius=at.radius,ot.shadowMapSize.copy(at.mapSize).multiply(at.getFrameExtents()),n.sunShadow[p]=ot,n.sunShadowMap[p]=ut;let Ht=at.getViewportCount();for(let Ft=0;Ft<Ht;Ft++)n.sunShadowMatrix[v+Ft]=at.getMatrix(Ft),n.sunShadowCascade[v+Ft]=at._cascadeData[Ft];v+=Ht,p++}n.sun[d]=j,d++}else if(N.isDirectionalLight){let j=t.get(N);if(j.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let at=N.shadow,ot=e.get(N);ot.shadowIntensity=at.intensity,ot.shadowBias=at.bias,ot.shadowNormalBias=at.normalBias,ot.shadowRadius=at.radius,ot.shadowMapSize=at.mapSize,n.directionalShadow[g]=ot,n.directionalShadowMap[g]=ut,n.directionalShadowMatrix[g]=N.shadow.matrix,y++}n.directional[g]=j,g++}else if(N.isSpotLight){let j=t.get(N);j.position.setFromMatrixPosition(N.matrixWorld),j.color.copy(k).multiplyScalar(J),j.distance=Z,j.coneCos=Math.cos(N.angle),j.penumbraCos=Math.cos(N.angle*(1-N.penumbra)),j.decay=N.decay,n.spot[E]=j;let at=N.shadow;if(N.map&&(n.spotLightMap[b]=N.map,b++,at.updateMatrices(N),N.castShadow&&T++),n.spotLightMatrix[E]=at.matrix,N.castShadow){let ot=e.get(N);ot.shadowIntensity=at.intensity,ot.shadowBias=at.bias,ot.shadowNormalBias=at.normalBias,ot.shadowRadius=at.radius,ot.shadowMapSize=at.mapSize,n.spotShadow[E]=ot,n.spotShadowMap[E]=ut,w++}E++}else if(N.isRectAreaLight){let j=t.get(N);j.color.copy(k).multiplyScalar(J),j.halfWidth.set(N.width*.5,0,0),j.halfHeight.set(0,N.height*.5,0),n.rectArea[x]=j,x++}else if(N.isPointLight){let j=t.get(N);if(j.color.copy(N.color).multiplyScalar(N.intensity),j.distance=N.distance,j.decay=N.decay,N.castShadow){let at=N.shadow,ot=e.get(N);ot.shadowIntensity=at.intensity,ot.shadowBias=at.bias,ot.shadowNormalBias=at.normalBias,ot.shadowRadius=at.radius,ot.shadowMapSize=at.mapSize,ot.shadowCameraNear=at.camera.near,ot.shadowCameraFar=at.camera.far,n.pointShadow[m]=ot,n.pointShadowMap[m]=ut,n.pointShadowMatrix[m]=N.shadow.matrix,S++}n.point[m]=j,m++}else if(N.isHemisphereLight){let j=t.get(N);j.skyColor.copy(N.color).multiplyScalar(J),j.groundColor.copy(N.groundColor).multiplyScalar(J),n.hemi[_]=j,_++}}x>0&&(r.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=At.LTC_FLOAT_1,n.rectAreaLTC2=At.LTC_FLOAT_2):(n.rectAreaLTC1=At.LTC_HALF_1,n.rectAreaLTC2=At.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=f,n.ambient[2]=u;let D=n.hash;(D.sunLength!==d||D.directionalLength!==g||D.pointLength!==m||D.spotLength!==E||D.rectAreaLength!==x||D.hemiLength!==_||D.numSunShadows!==p||D.numDirectionalShadows!==y||D.numPointShadows!==S||D.numSpotShadows!==w||D.numSpotMaps!==b||D.numLightProbes!==P)&&(n.sun.length=d,n.directional.length=g,n.spot.length=E,n.rectArea.length=x,n.point.length=m,n.hemi.length=_,n.sunShadow.length=p,n.sunShadowMap.length=p,n.sunShadowMatrix.length=v,n.sunShadowCascade.length=v,n.directionalShadow.length=y,n.directionalShadowMap.length=y,n.directionalShadowMatrix.length=y,n.pointShadow.length=S,n.pointShadowMap.length=S,n.pointShadowMatrix.length=S,n.spotShadow.length=w,n.spotShadowMap.length=w,n.spotLightMatrix.length=w+b-T,n.spotLightMap.length=b,n.numSpotLightShadowsWithMaps=T,n.numLightProbes=P,D.sunLength=d,D.directionalLength=g,D.pointLength=m,D.spotLength=E,D.rectAreaLength=x,D.hemiLength=_,D.numSunShadows=p,D.numDirectionalShadows=y,D.numPointShadows=S,D.numSpotShadows=w,D.numSpotMaps=b,D.numLightProbes=P,n.version=SE++)}function l(c,h){let f=0,u=0,d=0,p=0,v=0,g=0,m=h.matrixWorldInverse;for(let E=0,x=c.length;E<x;E++){let _=c[E];if(_.isSunLight){let y=n.sun[f];y.direction.setFromMatrixPosition(_.matrixWorld),y.direction.transformDirection(m),f++}else if(_.isDirectionalLight){let y=n.directional[u];y.direction.setFromMatrixPosition(_.matrixWorld),i.setFromMatrixPosition(_.target.matrixWorld),y.direction.sub(i),y.direction.transformDirection(m),u++}else if(_.isSpotLight){let y=n.spot[p];y.position.setFromMatrixPosition(_.matrixWorld),y.position.applyMatrix4(m),y.direction.setFromMatrixPosition(_.matrixWorld),i.setFromMatrixPosition(_.target.matrixWorld),y.direction.sub(i),y.direction.transformDirection(m),p++}else if(_.isRectAreaLight){let y=n.rectArea[v];y.position.setFromMatrixPosition(_.matrixWorld),y.position.applyMatrix4(m),a.identity(),s.copy(_.matrixWorld),s.premultiply(m),a.extractRotation(s),y.halfWidth.set(_.width*.5,0,0),y.halfHeight.set(0,_.height*.5,0),y.halfWidth.applyMatrix4(a),y.halfHeight.applyMatrix4(a),v++}else if(_.isPointLight){let y=n.point[d];y.position.setFromMatrixPosition(_.matrixWorld),y.position.applyMatrix4(m),d++}else if(_.isHemisphereLight){let y=n.hemi[g];y.direction.setFromMatrixPosition(_.matrixWorld),y.direction.transformDirection(m),g++}}}return{setup:o,setupView:l,state:n}}function N_(r){let t=new EE(r),e=[],n=[],i=[];function s(u){f.camera=u,e.length=0,n.length=0,i.length=0}function a(u){e.push(u)}function o(u){n.push(u)}function l(u){i.push(u)}function c(){t.setup(e)}function h(u){t.setupView(e,u)}let f={lightsArray:e,shadowsArray:n,lightProbeGridArray:i,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:s,state:f,setupLights:c,setupLightsView:h,pushLight:a,pushShadow:o,pushLightProbeGrid:l}}function wE(r){let t=new WeakMap;function e(i,s=0){let a=t.get(i),o;return a===void 0?(o=new N_(r),t.set(i,[o])):s>=a.length?(o=new N_(r),a.push(o)):o=a[s],o}function n(){t=new WeakMap}return{get:e,dispose:n}}var TE=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,AE=`uniform sampler2D shadow_pass;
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
}`,RE=[new I(1,0,0),new I(-1,0,0),new I(0,1,0),new I(0,-1,0),new I(0,0,1),new I(0,0,-1)],CE=[new I(0,-1,0),new I(0,-1,0),new I(0,0,1),new I(0,0,-1),new I(0,-1,0),new I(0,-1,0)],F_=new Gt,Wc=new I,Zp=new I;function PE(r,t,e){let n=new Vi,i=new it,s=new it,a=new ce,o=new za,l=new Ha,c={},h=e.maxTextureSize,f={[pr]:on,[on]:pr,[Ii]:Ii},u=new Te({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new it},radius:{value:4}},vertexShader:TE,fragmentShader:AE}),d=u.clone();d.defines.HORIZONTAL_PASS=1;let p=new Dt;p.setAttribute("position",new ae(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let v=new ne(p,u),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Vr;let m=this.type;this.render=function(S,w,b){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||S.length===0)return;this.type===Kd&&(Tt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=Vr);let T=r.getRenderTarget(),P=r.getActiveCubeFace(),D=r.getActiveMipmapLevel(),U=r.state;U.setBlending(ni),U.buffers.depth.getReversed()===!0?U.buffers.color.setClear(0,0,0,0):U.buffers.color.setClear(1,1,1,1),U.buffers.depth.setTest(!0),U.setScissorTest(!1);let O=m!==this.type;O&&w.traverse(function(N){N.material&&(Array.isArray(N.material)?N.material.forEach(k=>k.needsUpdate=!0):N.material.needsUpdate=!0)});for(let N=0,k=S.length;N<k;N++){let J=S[N],Z=J.shadow;if(Z===void 0){Tt("WebGLShadowMap:",J,"has no shadow.");continue}if(Z.autoUpdate===!1&&Z.needsUpdate===!1)continue;i.copy(Z.mapSize);let ut=Z.getFrameExtents();i.multiply(ut),s.copy(Z.mapSize),(i.x>h||i.y>h)&&(i.x>h&&(s.x=Math.floor(h/ut.x),i.x=s.x*ut.x,Z.mapSize.x=s.x),i.y>h&&(s.y=Math.floor(h/ut.y),i.y=s.y*ut.y,Z.mapSize.y=s.y));let j=r.state.buffers.depth.getReversed();if(Z.camera._reversedDepth=j,Z.map===null||O===!0){if(Z.map!==null&&(Z.map.depthTexture!==null&&(Z.map.depthTexture.dispose(),Z.map.depthTexture=null),Z.map.dispose()),this.type===Ls){if(J.isPointLight){Tt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}Z.map=new Ie(i.x,i.y,{format:_r,type:sn,minFilter:ye,magFilter:ye,generateMipmaps:!1}),Z.map.texture.name=J.name+".shadowMap",Z.map.depthTexture=new Ci(i.x,i.y,en),Z.map.depthTexture.name=J.name+".shadowMapDepth",Z.map.depthTexture.format=wi,Z.map.depthTexture.compareFunction=null,Z.map.depthTexture.minFilter=Fe,Z.map.depthTexture.magFilter=Fe}else J.isPointLight?(Z.map=new qc(i.x),Z.map.depthTexture=new cl(i.x,ii)):(Z.map=new Ie(i.x,i.y),Z.map.depthTexture=new Ci(i.x,i.y,ii)),Z.map.depthTexture.name=J.name+".shadowMap",Z.map.depthTexture.format=wi,this.type===Vr?(Z.map.depthTexture.compareFunction=j?kc:Hc,Z.map.depthTexture.minFilter=ye,Z.map.depthTexture.magFilter=ye):(Z.map.depthTexture.compareFunction=null,Z.map.depthTexture.minFilter=Fe,Z.map.depthTexture.magFilter=Fe);Z.camera.updateProjectionMatrix()}Z.map.isWebGLCubeRenderTarget!==!0&&(Z.map.width!==i.x||Z.map.height!==i.y)&&Z.map.setSize(i.x,i.y);let at=Z.map.isWebGLCubeRenderTarget?6:Z.getViewportCount();J.isPointLight!==!0&&Z.updateMatrices(J,b);for(let ot=0;ot<at;ot++){let Ht=Z.getCamera(ot);if(J.isPointLight){let Ft=Z.camera,fe=Z.matrix,te=J.distance||Ft.far;te!==Ft.far&&(Ft.far=te,Ft.updateProjectionMatrix()),Wc.setFromMatrixPosition(J.matrixWorld),Ft.position.copy(Wc),Zp.copy(Ft.position),Zp.add(RE[ot]),Ft.up.copy(CE[ot]),Ft.lookAt(Zp),Ft.updateMatrixWorld(),fe.makeTranslation(-Wc.x,-Wc.y,-Wc.z),F_.multiplyMatrices(Ft.projectionMatrix,Ft.matrixWorldInverse),Z._frustum.setFromProjectionMatrix(F_,Ft.coordinateSystem,Ft.reversedDepth)}if(Z.map.isWebGLCubeRenderTarget)r.setRenderTarget(Z.map,ot),r.clear();else{ot===0&&(r.setRenderTarget(Z.map),r.clear());let Ft=Z.getViewport(ot);a.set(s.x*Ft.x,s.y*Ft.y,s.x*Ft.z,s.y*Ft.w),U.viewport(a)}n=Z.getFrustum(ot),_(w,b,Ht,J,this.type)}Z.isPointLightShadow!==!0&&this.type===Ls&&E(Z,b),Z.needsUpdate=!1}m=this.type,g.needsUpdate=!1,r.setRenderTarget(T,P,D)};function E(S,w){let b=t.update(v);u.defines.VSM_SAMPLES!==S.blurSamples&&(u.defines.VSM_SAMPLES=S.blurSamples,d.defines.VSM_SAMPLES=S.blurSamples,u.needsUpdate=!0,d.needsUpdate=!0),S.mapPass===null?S.mapPass=new Ie(i.x,i.y,{format:_r,type:sn}):(S.mapPass.width!==S.map.width||S.mapPass.height!==S.map.height)&&S.mapPass.setSize(S.map.width,S.map.height),u.uniforms.shadow_pass.value=S.map.depthTexture,u.uniforms.resolution.value.set(S.map.width,S.map.height),u.uniforms.radius.value=S.radius,r.setRenderTarget(S.mapPass),r.clear(),r.renderBufferDirect(w,null,b,u,v,null),d.uniforms.shadow_pass.value=S.mapPass.texture,d.uniforms.resolution.value.set(S.map.width,S.map.height),d.uniforms.radius.value=S.radius,r.setRenderTarget(S.map),r.clear(),r.renderBufferDirect(w,null,b,d,v,null)}function x(S,w,b,T){let P=null,D=b.isPointLight===!0?S.customDistanceMaterial:S.customDepthMaterial;if(D!==void 0)P=D;else if(P=b.isPointLight===!0?l:o,r.localClippingEnabled&&w.clipShadows===!0&&Array.isArray(w.clippingPlanes)&&w.clippingPlanes.length!==0||w.displacementMap&&w.displacementScale!==0||w.alphaMap&&w.alphaTest>0||w.map&&w.alphaTest>0||w.alphaToCoverage===!0){let U=P.uuid,O=w.uuid,N=c[U];N===void 0&&(N={},c[U]=N);let k=N[O];k===void 0&&(k=P.clone(),N[O]=k,w.addEventListener("dispose",y)),P=k}if(P.visible=w.visible,P.wireframe=w.wireframe,T===Ls?P.side=w.shadowSide!==null?w.shadowSide:w.side:P.side=w.shadowSide!==null?w.shadowSide:f[w.side],P.alphaMap=w.alphaMap,P.alphaTest=w.alphaToCoverage===!0?.5:w.alphaTest,P.map=w.map,P.clipShadows=w.clipShadows,P.clippingPlanes=w.clippingPlanes,P.clipIntersection=w.clipIntersection,P.displacementMap=w.displacementMap,P.displacementScale=w.displacementScale,P.displacementBias=w.displacementBias,P.wireframeLinewidth=w.wireframeLinewidth,P.linewidth=w.linewidth,b.isPointLight===!0&&P.isMeshDistanceMaterial===!0){let U=r.properties.get(P);U.light=b}return P}function _(S,w,b,T,P){if(S.visible===!1)return;if(S.layers.test(w.layers)&&(S.isMesh||S.isLine||S.isPoints)&&(S.castShadow||S.receiveShadow&&P===Ls)&&(!S.frustumCulled||S.intersectsFrustum(n))){S.modelViewMatrix.multiplyMatrices(b.matrixWorldInverse,S.matrixWorld);let O=t.update(S),N=S.material;if(Array.isArray(N)){let k=O.groups;for(let J=0,Z=k.length;J<Z;J++){let ut=k[J],j=N[ut.materialIndex];if(j&&j.visible){let at=x(S,j,T,P);S.onBeforeShadow(r,S,w,b,O,at,ut),r.renderBufferDirect(b,null,O,at,S,ut),S.onAfterShadow(r,S,w,b,O,at,ut)}}}else if(N.visible){let k=x(S,N,T,P);S.onBeforeShadow(r,S,w,b,O,k,null),r.renderBufferDirect(b,null,O,k,S,null),S.onAfterShadow(r,S,w,b,O,k,null)}}let U=S.children;for(let O=0,N=U.length;O<N;O++)_(U[O],w,b,T,P)}function y(S){S.target.removeEventListener("dispose",y);for(let b in c){let T=c[b],P=S.target.uuid;P in T&&(T[P].dispose(),delete T[P])}}}function IE(r,t){function e(){let B=!1,vt=new ce,nt=null,yt=new ce(0,0,0,0);return{setMask:function(St){nt!==St&&!B&&(r.colorMask(St,St,St,St),nt=St)},setLocked:function(St){B=St},setClear:function(St,ft,Lt,Ot,he){he===!0&&(St*=Ot,ft*=Ot,Lt*=Ot),vt.set(St,ft,Lt,Ot),yt.equals(vt)===!1&&(r.clearColor(St,ft,Lt,Ot),yt.copy(vt))},reset:function(){B=!1,nt=null,yt.set(-1,0,0,0)}}}function n(){let B=!1,vt=!1,nt=null,yt=null,St=null;return{setReversed:function(ft){if(vt!==ft){let Lt=t.get("EXT_clip_control");ft?Lt.clipControlEXT(Lt.LOWER_LEFT_EXT,Lt.ZERO_TO_ONE_EXT):Lt.clipControlEXT(Lt.LOWER_LEFT_EXT,Lt.NEGATIVE_ONE_TO_ONE_EXT),vt=ft;let Ot=St;St=null,this.setClear(Ot)}},getReversed:function(){return vt},setTest:function(ft){ft?st(r.DEPTH_TEST):Mt(r.DEPTH_TEST)},setMask:function(ft){nt!==ft&&!B&&(r.depthMask(ft),nt=ft)},setFunc:function(ft){if(vt&&(ft=r_[ft]),yt!==ft){switch(ft){case Xo:r.depthFunc(r.NEVER);break;case qo:r.depthFunc(r.ALWAYS);break;case Yo:r.depthFunc(r.LESS);break;case ds:r.depthFunc(r.LEQUAL);break;case Zo:r.depthFunc(r.EQUAL);break;case $o:r.depthFunc(r.GEQUAL);break;case Jo:r.depthFunc(r.GREATER);break;case Ko:r.depthFunc(r.NOTEQUAL);break;default:r.depthFunc(r.LEQUAL)}yt=ft}},setLocked:function(ft){B=ft},setClear:function(ft){St!==ft&&(St=ft,vt&&(ft=1-ft),r.clearDepth(ft))},reset:function(){B=!1,nt=null,yt=null,St=null,vt=!1}}}function i(){let B=!1,vt=null,nt=null,yt=null,St=null,ft=null,Lt=null,Ot=null,he=null;return{setTest:function(ie){B||(ie?st(r.STENCIL_TEST):Mt(r.STENCIL_TEST))},setMask:function(ie){vt!==ie&&!B&&(r.stencilMask(ie),vt=ie)},setFunc:function(ie,_n,Ln){(nt!==ie||yt!==_n||St!==Ln)&&(r.stencilFunc(ie,_n,Ln),nt=ie,yt=_n,St=Ln)},setOp:function(ie,_n,Ln){(ft!==ie||Lt!==_n||Ot!==Ln)&&(r.stencilOp(ie,_n,Ln),ft=ie,Lt=_n,Ot=Ln)},setLocked:function(ie){B=ie},setClear:function(ie){he!==ie&&(r.clearStencil(ie),he=ie)},reset:function(){B=!1,vt=null,nt=null,yt=null,St=null,ft=null,Lt=null,Ot=null,he=null}}}let s=new e,a=new n,o=new i,l=new WeakMap,c=new WeakMap,h={},f={},u={},d=new WeakMap,p=[],v=null,g=!1,m=null,E=null,x=null,_=null,y=null,S=null,w=null,b=new ct(0,0,0),T=0,P=!1,D=null,U=null,O=null,N=null,k=null,J=r.getParameter(r.MAX_COMBINED_TEXTURE_IMAGE_UNITS),Z=!1,ut=0,j=r.getParameter(r.VERSION);j.indexOf("WebGL")!==-1?(ut=parseFloat(/^WebGL (\d)/.exec(j)[1]),Z=ut>=1):j.indexOf("OpenGL ES")!==-1&&(ut=parseFloat(/^OpenGL ES (\d)/.exec(j)[1]),Z=ut>=2);let at=null,ot={},Ht=r.getParameter(r.SCISSOR_BOX),Ft=r.getParameter(r.VIEWPORT),fe=new ce().fromArray(Ht),te=new ce().fromArray(Ft);function jt(B,vt,nt,yt){let St=new Uint8Array(4),ft=r.createTexture();r.bindTexture(B,ft),r.texParameteri(B,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(B,r.TEXTURE_MAG_FILTER,r.NEAREST);for(let Lt=0;Lt<nt;Lt++)B===r.TEXTURE_3D||B===r.TEXTURE_2D_ARRAY?r.texImage3D(vt,0,r.RGBA,1,1,yt,0,r.RGBA,r.UNSIGNED_BYTE,St):r.texImage2D(vt+Lt,0,r.RGBA,1,1,0,r.RGBA,r.UNSIGNED_BYTE,St);return ft}let tt={};tt[r.TEXTURE_2D]=jt(r.TEXTURE_2D,r.TEXTURE_2D,1),tt[r.TEXTURE_CUBE_MAP]=jt(r.TEXTURE_CUBE_MAP,r.TEXTURE_CUBE_MAP_POSITIVE_X,6),tt[r.TEXTURE_2D_ARRAY]=jt(r.TEXTURE_2D_ARRAY,r.TEXTURE_2D_ARRAY,1,1),tt[r.TEXTURE_3D]=jt(r.TEXTURE_3D,r.TEXTURE_3D,1,1),s.setClear(0,0,0,1),a.setClear(1),o.setClear(0),st(r.DEPTH_TEST),a.setFunc(ds),gt(!1),bt(uf),st(r.CULL_FACE),pt(ni);function st(B){h[B]!==!0&&(r.enable(B),h[B]=!0)}function Mt(B){h[B]!==!1&&(r.disable(B),h[B]=!1)}function Zt(B,vt){return u[B]!==vt?(r.bindFramebuffer(B,vt),u[B]=vt,B===r.DRAW_FRAMEBUFFER&&(u[r.FRAMEBUFFER]=vt),B===r.FRAMEBUFFER&&(u[r.DRAW_FRAMEBUFFER]=vt),!0):!1}function Ct(B,vt){let nt=p,yt=!1;if(B){nt=d.get(vt),nt===void 0&&(nt=[],d.set(vt,nt));let St=B.textures;if(nt.length!==St.length||nt[0]!==r.COLOR_ATTACHMENT0){for(let ft=0,Lt=St.length;ft<Lt;ft++)nt[ft]=r.COLOR_ATTACHMENT0+ft;nt.length=St.length,yt=!0}}else nt[0]!==r.BACK&&(nt[0]=r.BACK,yt=!0);yt&&r.drawBuffers(nt)}function $t(B){return v!==B?(r.useProgram(B),v=B,!0):!1}let ge={[Xr]:r.FUNC_ADD,[Qd]:r.FUNC_SUBTRACT,[tp]:r.FUNC_REVERSE_SUBTRACT};ge[ep]=r.MIN,ge[np]=r.MAX;let lt={[ip]:r.ZERO,[rp]:r.ONE,[sp]:r.SRC_COLOR,[pf]:r.SRC_ALPHA,[up]:r.SRC_ALPHA_SATURATE,[cp]:r.DST_COLOR,[op]:r.DST_ALPHA,[ap]:r.ONE_MINUS_SRC_COLOR,[mf]:r.ONE_MINUS_SRC_ALPHA,[hp]:r.ONE_MINUS_DST_COLOR,[lp]:r.ONE_MINUS_DST_ALPHA,[fp]:r.CONSTANT_COLOR,[dp]:r.ONE_MINUS_CONSTANT_COLOR,[pp]:r.CONSTANT_ALPHA,[mp]:r.ONE_MINUS_CONSTANT_ALPHA};function pt(B,vt,nt,yt,St,ft,Lt,Ot,he,ie){if(B===ni){g===!0&&(Mt(r.BLEND),g=!1);return}if(g===!1&&(st(r.BLEND),g=!0),B!==jd){if(B!==m||ie!==P){if((E!==Xr||y!==Xr)&&(r.blendEquation(r.FUNC_ADD),E=Xr,y=Xr),ie)switch(B){case Ds:r.blendFuncSeparate(r.ONE,r.ONE_MINUS_SRC_ALPHA,r.ONE,r.ONE_MINUS_SRC_ALPHA);break;case Wr:r.blendFunc(r.ONE,r.ONE);break;case ff:r.blendFuncSeparate(r.ZERO,r.ONE_MINUS_SRC_COLOR,r.ZERO,r.ONE);break;case df:r.blendFuncSeparate(r.DST_COLOR,r.ONE_MINUS_SRC_ALPHA,r.ZERO,r.ONE);break;default:kt("WebGLState: Invalid blending: ",B);break}else switch(B){case Ds:r.blendFuncSeparate(r.SRC_ALPHA,r.ONE_MINUS_SRC_ALPHA,r.ONE,r.ONE_MINUS_SRC_ALPHA);break;case Wr:r.blendFuncSeparate(r.SRC_ALPHA,r.ONE,r.ONE,r.ONE);break;case ff:kt("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case df:kt("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:kt("WebGLState: Invalid blending: ",B);break}x=null,_=null,S=null,w=null,b.set(0,0,0),T=0,m=B,P=ie}return}St=St||vt,ft=ft||nt,Lt=Lt||yt,(vt!==E||St!==y)&&(r.blendEquationSeparate(ge[vt],ge[St]),E=vt,y=St),(nt!==x||yt!==_||ft!==S||Lt!==w)&&(r.blendFuncSeparate(lt[nt],lt[yt],lt[ft],lt[Lt]),x=nt,_=yt,S=ft,w=Lt),(Ot.equals(b)===!1||he!==T)&&(r.blendColor(Ot.r,Ot.g,Ot.b,he),b.copy(Ot),T=he),m=B,P=!1}function _t(B,vt){B.side===Ii?Mt(r.CULL_FACE):st(r.CULL_FACE);let nt=B.side===on;vt&&(nt=!nt),gt(nt),B.blending===Ds&&B.transparent===!1?pt(ni):pt(B.blending,B.blendEquation,B.blendSrc,B.blendDst,B.blendEquationAlpha,B.blendSrcAlpha,B.blendDstAlpha,B.blendColor,B.blendAlpha,B.premultipliedAlpha),a.setFunc(B.depthFunc),a.setTest(B.depthTest),a.setMask(B.depthWrite),s.setMask(B.colorWrite);let yt=B.stencilWrite;o.setTest(yt),yt&&(o.setMask(B.stencilWriteMask),o.setFunc(B.stencilFunc,B.stencilRef,B.stencilFuncMask),o.setOp(B.stencilFail,B.stencilZFail,B.stencilZPass)),Wt(B.polygonOffset,B.polygonOffsetFactor,B.polygonOffsetUnits),B.alphaToCoverage===!0?st(r.SAMPLE_ALPHA_TO_COVERAGE):Mt(r.SAMPLE_ALPHA_TO_COVERAGE)}function gt(B){D!==B&&(B?r.frontFace(r.CW):r.frontFace(r.CCW),D=B)}function bt(B){B!==$d?(st(r.CULL_FACE),B!==U&&(B===uf?r.cullFace(r.BACK):B===Jd?r.cullFace(r.FRONT):r.cullFace(r.FRONT_AND_BACK))):Mt(r.CULL_FACE),U=B}function qt(B){B!==O&&(Z&&r.lineWidth(B),O=B)}function Wt(B,vt,nt){B?(st(r.POLYGON_OFFSET_FILL),(N!==vt||k!==nt)&&(N=vt,k=nt,a.getReversed()&&(vt=-vt),r.polygonOffset(vt,nt))):Mt(r.POLYGON_OFFSET_FILL)}function G(B){B?st(r.SCISSOR_TEST):Mt(r.SCISSOR_TEST)}function X(B){B===void 0&&(B=r.TEXTURE0+J-1),at!==B&&(r.activeTexture(B),at=B)}function C(B,vt,nt){nt===void 0&&(at===null?nt=r.TEXTURE0+J-1:nt=at);let yt=ot[nt];yt===void 0&&(yt={type:void 0,texture:void 0},ot[nt]=yt),(yt.type!==B||yt.texture!==vt)&&(at!==nt&&(r.activeTexture(nt),at=nt),r.bindTexture(B,vt||tt[B]),yt.type=B,yt.texture=vt)}function V(){let B=ot[at];B!==void 0&&B.type!==void 0&&(r.bindTexture(B.type,null),B.type=void 0,B.texture=void 0)}function et(){try{r.compressedTexImage2D(...arguments)}catch(B){kt("WebGLState:",B)}}function A(){try{r.compressedTexImage3D(...arguments)}catch(B){kt("WebGLState:",B)}}function M(){try{r.texSubImage2D(...arguments)}catch(B){kt("WebGLState:",B)}}function L(){try{r.texSubImage3D(...arguments)}catch(B){kt("WebGLState:",B)}}function F(){try{r.compressedTexSubImage2D(...arguments)}catch(B){kt("WebGLState:",B)}}function z(){try{r.compressedTexSubImage3D(...arguments)}catch(B){kt("WebGLState:",B)}}function Q(){try{r.texStorage2D(...arguments)}catch(B){kt("WebGLState:",B)}}function rt(){try{r.texStorage3D(...arguments)}catch(B){kt("WebGLState:",B)}}function W(){try{r.texImage2D(...arguments)}catch(B){kt("WebGLState:",B)}}function $(){try{r.texImage3D(...arguments)}catch(B){kt("WebGLState:",B)}}function dt(B){return f[B]!==void 0?f[B]:r.getParameter(B)}function Et(B,vt){f[B]!==vt&&(r.pixelStorei(B,vt),f[B]=vt)}function mt(B){fe.equals(B)===!1&&(r.scissor(B.x,B.y,B.z,B.w),fe.copy(B))}function xt(B){te.equals(B)===!1&&(r.viewport(B.x,B.y,B.z,B.w),te.copy(B))}function wt(B,vt){let nt=c.get(vt);nt===void 0&&(nt=new WeakMap,c.set(vt,nt));let yt=nt.get(B);yt===void 0&&(yt=r.getUniformBlockIndex(vt,B.name),nt.set(B,yt))}function It(B,vt){let yt=c.get(vt).get(B);l.get(vt)!==yt&&(r.uniformBlockBinding(vt,yt,B.__bindingPointIndex),l.set(vt,yt))}function Xt(){r.disable(r.BLEND),r.disable(r.CULL_FACE),r.disable(r.DEPTH_TEST),r.disable(r.POLYGON_OFFSET_FILL),r.disable(r.SCISSOR_TEST),r.disable(r.STENCIL_TEST),r.disable(r.SAMPLE_ALPHA_TO_COVERAGE),r.blendEquation(r.FUNC_ADD),r.blendFunc(r.ONE,r.ZERO),r.blendFuncSeparate(r.ONE,r.ZERO,r.ONE,r.ZERO),r.blendColor(0,0,0,0),r.colorMask(!0,!0,!0,!0),r.clearColor(0,0,0,0),r.depthMask(!0),r.depthFunc(r.LESS),a.setReversed(!1),r.clearDepth(1),r.stencilMask(4294967295),r.stencilFunc(r.ALWAYS,0,4294967295),r.stencilOp(r.KEEP,r.KEEP,r.KEEP),r.clearStencil(0),r.cullFace(r.BACK),r.frontFace(r.CCW),r.polygonOffset(0,0),r.activeTexture(r.TEXTURE0),r.bindFramebuffer(r.FRAMEBUFFER,null),r.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),r.bindFramebuffer(r.READ_FRAMEBUFFER,null),r.useProgram(null),r.lineWidth(1),r.scissor(0,0,r.canvas.width,r.canvas.height),r.viewport(0,0,r.canvas.width,r.canvas.height),r.pixelStorei(r.PACK_ALIGNMENT,4),r.pixelStorei(r.UNPACK_ALIGNMENT,4),r.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,!1),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),r.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,r.BROWSER_DEFAULT_WEBGL),r.pixelStorei(r.PACK_ROW_LENGTH,0),r.pixelStorei(r.PACK_SKIP_PIXELS,0),r.pixelStorei(r.PACK_SKIP_ROWS,0),r.pixelStorei(r.UNPACK_ROW_LENGTH,0),r.pixelStorei(r.UNPACK_IMAGE_HEIGHT,0),r.pixelStorei(r.UNPACK_SKIP_PIXELS,0),r.pixelStorei(r.UNPACK_SKIP_ROWS,0),r.pixelStorei(r.UNPACK_SKIP_IMAGES,0),h={},f={},at=null,ot={},u={},d=new WeakMap,p=[],v=null,g=!1,m=null,E=null,x=null,_=null,y=null,S=null,w=null,b=new ct(0,0,0),T=0,P=!1,D=null,U=null,O=null,N=null,k=null,fe.set(0,0,r.canvas.width,r.canvas.height),te.set(0,0,r.canvas.width,r.canvas.height),s.reset(),a.reset(),o.reset()}return{buffers:{color:s,depth:a,stencil:o},enable:st,disable:Mt,bindFramebuffer:Zt,drawBuffers:Ct,useProgram:$t,setBlending:pt,setMaterial:_t,setFlipSided:gt,setCullFace:bt,setLineWidth:qt,setPolygonOffset:Wt,setScissorTest:G,activeTexture:X,bindTexture:C,unbindTexture:V,compressedTexImage2D:et,compressedTexImage3D:A,texImage2D:W,texImage3D:$,pixelStorei:Et,getParameter:dt,updateUBOMapping:wt,uniformBlockBinding:It,texStorage2D:Q,texStorage3D:rt,texSubImage2D:M,texSubImage3D:L,compressedTexSubImage2D:F,compressedTexSubImage3D:z,scissor:mt,viewport:xt,reset:Xt}}function LE(r,t,e,n,i,s,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new it,h=new WeakMap,f=new Set,u,d=new WeakMap,p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function v(A,M){return p?new OffscreenCanvas(A,M):Sa("canvas")}function g(A,M,L){let F=1,z=et(A);if((z.width>L||z.height>L)&&(F=L/Math.max(z.width,z.height)),F<1)if(typeof HTMLImageElement<"u"&&A instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&A instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&A instanceof ImageBitmap||typeof VideoFrame<"u"&&A instanceof VideoFrame){let Q=Math.floor(F*z.width),rt=Math.floor(F*z.height);u===void 0&&(u=v(Q,rt));let W=M?v(Q,rt):u;return W.width=Q,W.height=rt,W.getContext("2d").drawImage(A,0,0,Q,rt),Tt("WebGLRenderer: Texture has been resized from ("+z.width+"x"+z.height+") to ("+Q+"x"+rt+")."),W}else return"data"in A&&Tt("WebGLRenderer: Image in DataTexture is too big ("+z.width+"x"+z.height+")."),A;return A}function m(A){return A.generateMipmaps}function E(A){r.generateMipmap(A)}function x(A){return A.isWebGLCubeRenderTarget?r.TEXTURE_CUBE_MAP:A.isWebGL3DRenderTarget?r.TEXTURE_3D:A.isWebGLArrayRenderTarget||A.isCompressedArrayTexture?r.TEXTURE_2D_ARRAY:r.TEXTURE_2D}function _(A,M,L,F,z,Q=!1){if(A!==null){if(r[A]!==void 0)return r[A];Tt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+A+"'")}let rt;F&&(rt=t.get("EXT_texture_norm16"),rt||Tt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let W=M;if(M===r.RED&&(L===r.FLOAT&&(W=r.R32F),L===r.HALF_FLOAT&&(W=r.R16F),L===r.UNSIGNED_BYTE&&(W=r.R8),L===r.UNSIGNED_SHORT&&rt&&(W=rt.R16_EXT),L===r.SHORT&&rt&&(W=rt.R16_SNORM_EXT)),M===r.RED_INTEGER&&(L===r.UNSIGNED_BYTE&&(W=r.R8UI),L===r.UNSIGNED_SHORT&&(W=r.R16UI),L===r.UNSIGNED_INT&&(W=r.R32UI),L===r.BYTE&&(W=r.R8I),L===r.SHORT&&(W=r.R16I),L===r.INT&&(W=r.R32I)),M===r.RG&&(L===r.FLOAT&&(W=r.RG32F),L===r.HALF_FLOAT&&(W=r.RG16F),L===r.UNSIGNED_BYTE&&(W=r.RG8),L===r.UNSIGNED_SHORT&&rt&&(W=rt.RG16_EXT),L===r.SHORT&&rt&&(W=rt.RG16_SNORM_EXT)),M===r.RG_INTEGER&&(L===r.UNSIGNED_BYTE&&(W=r.RG8UI),L===r.UNSIGNED_SHORT&&(W=r.RG16UI),L===r.UNSIGNED_INT&&(W=r.RG32UI),L===r.BYTE&&(W=r.RG8I),L===r.SHORT&&(W=r.RG16I),L===r.INT&&(W=r.RG32I)),M===r.RGB_INTEGER&&(L===r.UNSIGNED_BYTE&&(W=r.RGB8UI),L===r.UNSIGNED_SHORT&&(W=r.RGB16UI),L===r.UNSIGNED_INT&&(W=r.RGB32UI),L===r.BYTE&&(W=r.RGB8I),L===r.SHORT&&(W=r.RGB16I),L===r.INT&&(W=r.RGB32I)),M===r.RGBA_INTEGER&&(L===r.UNSIGNED_BYTE&&(W=r.RGBA8UI),L===r.UNSIGNED_SHORT&&(W=r.RGBA16UI),L===r.UNSIGNED_INT&&(W=r.RGBA32UI),L===r.BYTE&&(W=r.RGBA8I),L===r.SHORT&&(W=r.RGBA16I),L===r.INT&&(W=r.RGBA32I)),M===r.RGB&&(L===r.UNSIGNED_SHORT&&rt&&(W=rt.RGB16_EXT),L===r.SHORT&&rt&&(W=rt.RGB16_SNORM_EXT),L===r.UNSIGNED_INT_5_9_9_9_REV&&(W=r.RGB9_E5),L===r.UNSIGNED_INT_10F_11F_11F_REV&&(W=r.R11F_G11F_B10F)),M===r.RGBA){let $=Q?Ma:se.getTransfer(z);L===r.FLOAT&&(W=r.RGBA32F),L===r.HALF_FLOAT&&(W=r.RGBA16F),L===r.UNSIGNED_BYTE&&(W=$===pe?r.SRGB8_ALPHA8:r.RGBA8),L===r.UNSIGNED_SHORT&&rt&&(W=rt.RGBA16_EXT),L===r.SHORT&&rt&&(W=rt.RGBA16_SNORM_EXT),L===r.UNSIGNED_SHORT_4_4_4_4&&(W=r.RGBA4),L===r.UNSIGNED_SHORT_5_5_5_1&&(W=r.RGB5_A1)}return(W===r.R16F||W===r.R32F||W===r.RG16F||W===r.RG32F||W===r.RGBA16F||W===r.RGBA32F)&&t.get("EXT_color_buffer_float"),W}function y(A,M){let L;return A?M===null||M===ii||M===Os?L=r.DEPTH24_STENCIL8:M===en?L=r.DEPTH32F_STENCIL8:M===Us&&(L=r.DEPTH24_STENCIL8,Tt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):M===null||M===ii||M===Os?L=r.DEPTH_COMPONENT24:M===en?L=r.DEPTH_COMPONENT32F:M===Us&&(L=r.DEPTH_COMPONENT16),L}function S(A,M){return m(A)===!0||A.isFramebufferTexture&&A.minFilter!==Fe&&A.minFilter!==ye?Math.log2(Math.max(M.width,M.height))+1:A.mipmaps!==void 0&&A.mipmaps.length>0?A.mipmaps.length:A.isCompressedTexture&&Array.isArray(A.image)?M.mipmaps.length:1}function w(A){let M=A.target;M.removeEventListener("dispose",w),T(M),M.isVideoTexture&&h.delete(M),M.isHTMLTexture&&f.delete(M)}function b(A){let M=A.target;M.removeEventListener("dispose",b),D(M)}function T(A){let M=n.get(A);if(M.__webglInit===void 0)return;let L=A.source,F=d.get(L);if(F){let z=F[M.__cacheKey];z.usedTimes--,z.usedTimes===0&&P(A),Object.keys(F).length===0&&d.delete(L)}n.remove(A)}function P(A){let M=n.get(A);r.deleteTexture(M.__webglTexture);let L=A.source,F=d.get(L);delete F[M.__cacheKey],a.memory.textures--}function D(A){let M=n.get(A);if(A.depthTexture&&(A.depthTexture.dispose(),n.remove(A.depthTexture)),A.isWebGLCubeRenderTarget)for(let F=0;F<6;F++){if(Array.isArray(M.__webglFramebuffer[F]))for(let z=0;z<M.__webglFramebuffer[F].length;z++)r.deleteFramebuffer(M.__webglFramebuffer[F][z]);else r.deleteFramebuffer(M.__webglFramebuffer[F]);M.__webglDepthbuffer&&r.deleteRenderbuffer(M.__webglDepthbuffer[F])}else{if(Array.isArray(M.__webglFramebuffer))for(let F=0;F<M.__webglFramebuffer.length;F++)r.deleteFramebuffer(M.__webglFramebuffer[F]);else r.deleteFramebuffer(M.__webglFramebuffer);if(M.__webglDepthbuffer&&r.deleteRenderbuffer(M.__webglDepthbuffer),M.__webglMultisampledFramebuffer&&r.deleteFramebuffer(M.__webglMultisampledFramebuffer),M.__webglColorRenderbuffer)for(let F=0;F<M.__webglColorRenderbuffer.length;F++)M.__webglColorRenderbuffer[F]&&r.deleteRenderbuffer(M.__webglColorRenderbuffer[F]);M.__webglDepthRenderbuffer&&r.deleteRenderbuffer(M.__webglDepthRenderbuffer)}let L=A.textures;for(let F=0,z=L.length;F<z;F++){let Q=n.get(L[F]);Q.__webglTexture&&(r.deleteTexture(Q.__webglTexture),a.memory.textures--),n.remove(L[F])}n.remove(A)}let U=0;function O(){U=0}function N(){return U}function k(A){U=A}function J(){let A=U;return A>=i.maxTextures&&Tt("WebGLTextures: Trying to use "+(A+1)+" texture units while this GPU supports only "+i.maxTextures),U+=1,A}function Z(A){let M=[];return M.push(A.wrapS),M.push(A.wrapT),M.push(A.wrapR||0),M.push(A.magFilter),M.push(A.minFilter),M.push(A.anisotropy),M.push(A.internalFormat),M.push(A.format),M.push(A.type),M.push(A.generateMipmaps),M.push(A.premultiplyAlpha),M.push(A.flipY),M.push(A.unpackAlignment),M.push(A.colorSpace),M.join()}function ut(A,M){let L=n.get(A);if(A.isVideoTexture&&C(A),A.isRenderTargetTexture===!1&&A.isExternalTexture!==!0&&A.version>0&&L.__version!==A.version){let F=A.image;if(F===null)Tt("WebGLRenderer: Texture marked for update but no image data found.");else if(F.complete===!1)Tt("WebGLRenderer: Texture marked for update but image is incomplete");else{Mt(L,A,M);return}}else A.isExternalTexture&&(L.__webglTexture=A.sourceTexture?A.sourceTexture:null);e.bindTexture(r.TEXTURE_2D,L.__webglTexture,r.TEXTURE0+M)}function j(A,M){let L=n.get(A);if(A.isRenderTargetTexture===!1&&A.version>0&&L.__version!==A.version){Mt(L,A,M);return}else A.isExternalTexture&&(L.__webglTexture=A.sourceTexture?A.sourceTexture:null);e.bindTexture(r.TEXTURE_2D_ARRAY,L.__webglTexture,r.TEXTURE0+M)}function at(A,M){let L=n.get(A);if(A.isRenderTargetTexture===!1&&A.version>0&&L.__version!==A.version){Mt(L,A,M);return}e.bindTexture(r.TEXTURE_3D,L.__webglTexture,r.TEXTURE0+M)}function ot(A,M){let L=n.get(A);if(A.isCubeDepthTexture!==!0&&A.version>0&&L.__version!==A.version){Zt(L,A,M);return}e.bindTexture(r.TEXTURE_CUBE_MAP,L.__webglTexture,r.TEXTURE0+M)}let Ht={[Xn]:r.REPEAT,[Un]:r.CLAMP_TO_EDGE,[xa]:r.MIRRORED_REPEAT},Ft={[Fe]:r.NEAREST,[gf]:r.NEAREST_MIPMAP_NEAREST,[Fs]:r.NEAREST_MIPMAP_LINEAR,[ye]:r.LINEAR,[io]:r.LINEAR_MIPMAP_NEAREST,[mn]:r.LINEAR_MIPMAP_LINEAR},fe={[wp]:r.NEVER,[Pp]:r.ALWAYS,[Tp]:r.LESS,[Hc]:r.LEQUAL,[Ap]:r.EQUAL,[kc]:r.GEQUAL,[Rp]:r.GREATER,[Cp]:r.NOTEQUAL};function te(A,M){if(M.type===en&&t.has("OES_texture_float_linear")===!1&&(M.magFilter===ye||M.magFilter===io||M.magFilter===Fs||M.magFilter===mn||M.minFilter===ye||M.minFilter===io||M.minFilter===Fs||M.minFilter===mn)&&Tt("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),r.texParameteri(A,r.TEXTURE_WRAP_S,Ht[M.wrapS]),r.texParameteri(A,r.TEXTURE_WRAP_T,Ht[M.wrapT]),(A===r.TEXTURE_3D||A===r.TEXTURE_2D_ARRAY)&&r.texParameteri(A,r.TEXTURE_WRAP_R,Ht[M.wrapR]),r.texParameteri(A,r.TEXTURE_MAG_FILTER,Ft[M.magFilter]),r.texParameteri(A,r.TEXTURE_MIN_FILTER,Ft[M.minFilter]),M.compareFunction&&(r.texParameteri(A,r.TEXTURE_COMPARE_MODE,r.COMPARE_REF_TO_TEXTURE),r.texParameteri(A,r.TEXTURE_COMPARE_FUNC,fe[M.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(M.magFilter===Fe||M.minFilter!==Fs&&M.minFilter!==mn||M.type===en&&t.has("OES_texture_float_linear")===!1)return;if(M.anisotropy>1||n.get(M).__currentAnisotropy){let L=t.get("EXT_texture_filter_anisotropic");r.texParameterf(A,L.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(M.anisotropy,i.getMaxAnisotropy())),n.get(M).__currentAnisotropy=M.anisotropy}}}function jt(A,M){let L=!1;A.__webglInit===void 0&&(A.__webglInit=!0,M.addEventListener("dispose",w));let F=M.source,z=d.get(F);z===void 0&&(z={},d.set(F,z));let Q=Z(M);if(Q!==A.__cacheKey){z[Q]===void 0&&(z[Q]={texture:r.createTexture(),usedTimes:0},a.memory.textures++,L=!0),z[Q].usedTimes++;let rt=z[A.__cacheKey];rt!==void 0&&(z[A.__cacheKey].usedTimes--,rt.usedTimes===0&&P(M)),A.__cacheKey=Q,A.__webglTexture=z[Q].texture}return L}function tt(A,M,L){return Math.floor(Math.floor(A/L)/M)}function st(A,M,L,F){let Q=A.updateRanges;if(Q.length===0)e.texSubImage2D(r.TEXTURE_2D,0,0,0,M.width,M.height,L,F,M.data);else{Q.sort((Et,mt)=>Et.start-mt.start);let rt=0;for(let Et=1;Et<Q.length;Et++){let mt=Q[rt],xt=Q[Et],wt=mt.start+mt.count,It=tt(xt.start,M.width,4),Xt=tt(mt.start,M.width,4);xt.start<=wt+1&&It===Xt&&tt(xt.start+xt.count-1,M.width,4)===It?mt.count=Math.max(mt.count,xt.start+xt.count-mt.start):(++rt,Q[rt]=xt)}Q.length=rt+1;let W=e.getParameter(r.UNPACK_ROW_LENGTH),$=e.getParameter(r.UNPACK_SKIP_PIXELS),dt=e.getParameter(r.UNPACK_SKIP_ROWS);e.pixelStorei(r.UNPACK_ROW_LENGTH,M.width);for(let Et=0,mt=Q.length;Et<mt;Et++){let xt=Q[Et],wt=Math.floor(xt.start/4),It=Math.ceil(xt.count/4),Xt=wt%M.width,B=Math.floor(wt/M.width),vt=It,nt=1;e.pixelStorei(r.UNPACK_SKIP_PIXELS,Xt),e.pixelStorei(r.UNPACK_SKIP_ROWS,B),e.texSubImage2D(r.TEXTURE_2D,0,Xt,B,vt,nt,L,F,M.data)}A.clearUpdateRanges(),e.pixelStorei(r.UNPACK_ROW_LENGTH,W),e.pixelStorei(r.UNPACK_SKIP_PIXELS,$),e.pixelStorei(r.UNPACK_SKIP_ROWS,dt)}}function Mt(A,M,L){let F=r.TEXTURE_2D;(M.isDataArrayTexture||M.isCompressedArrayTexture)&&(F=r.TEXTURE_2D_ARRAY),M.isData3DTexture&&(F=r.TEXTURE_3D);let z=jt(A,M),Q=M.source;e.bindTexture(F,A.__webglTexture,r.TEXTURE0+L);let rt=n.get(Q);if(Q.version!==rt.__version||z===!0){if(e.activeTexture(r.TEXTURE0+L),(typeof ImageBitmap<"u"&&M.image instanceof ImageBitmap)===!1){let nt=se.getPrimaries(se.workingColorSpace),yt=M.colorSpace===Je?null:se.getPrimaries(M.colorSpace),St=M.colorSpace===Je||nt===yt?r.NONE:r.BROWSER_DEFAULT_WEBGL;e.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,M.flipY),e.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),e.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,St)}e.pixelStorei(r.UNPACK_ALIGNMENT,M.unpackAlignment);let $=g(M.image,!1,i.maxTextureSize);$=V(M,$);let dt=s.convert(M.format,M.colorSpace),Et=s.convert(M.type),mt=_(M.internalFormat,dt,Et,M.normalized,M.colorSpace,M.isVideoTexture);te(F,M);let xt,wt=M.mipmaps,It=M.isVideoTexture!==!0,Xt=rt.__version===void 0||z===!0,B=Q.dataReady,vt=S(M,$);if(M.isDepthTexture)mt=y(M.format===gr,M.type),Xt&&(It?e.texStorage2D(r.TEXTURE_2D,1,mt,$.width,$.height):e.texImage2D(r.TEXTURE_2D,0,mt,$.width,$.height,0,dt,Et,null));else if(M.isDataTexture)if(wt.length>0){It&&Xt&&e.texStorage2D(r.TEXTURE_2D,vt,mt,wt[0].width,wt[0].height);for(let nt=0,yt=wt.length;nt<yt;nt++)xt=wt[nt],It?B&&e.texSubImage2D(r.TEXTURE_2D,nt,0,0,xt.width,xt.height,dt,Et,xt.data):e.texImage2D(r.TEXTURE_2D,nt,mt,xt.width,xt.height,0,dt,Et,xt.data);M.generateMipmaps=!1}else It?(Xt&&e.texStorage2D(r.TEXTURE_2D,vt,mt,$.width,$.height),B&&st(M,$,dt,Et)):e.texImage2D(r.TEXTURE_2D,0,mt,$.width,$.height,0,dt,Et,$.data);else if(M.isCompressedTexture)if(M.isCompressedArrayTexture){It&&Xt&&e.texStorage3D(r.TEXTURE_2D_ARRAY,vt,mt,wt[0].width,wt[0].height,$.depth);for(let nt=0,yt=wt.length;nt<yt;nt++)if(xt=wt[nt],M.format!==nn)if(dt!==null)if(It){if(B)if(M.layerUpdates.size>0){let St=Tf(xt.width,xt.height,M.format,M.type);for(let ft of M.layerUpdates){let Lt=xt.data.subarray(ft*St/xt.data.BYTES_PER_ELEMENT,(ft+1)*St/xt.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(r.TEXTURE_2D_ARRAY,nt,0,0,ft,xt.width,xt.height,1,dt,Lt)}}else e.compressedTexSubImage3D(r.TEXTURE_2D_ARRAY,nt,0,0,0,xt.width,xt.height,$.depth,dt,xt.data)}else e.compressedTexImage3D(r.TEXTURE_2D_ARRAY,nt,mt,xt.width,xt.height,$.depth,0,xt.data,0,0);else Tt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else It?B&&e.texSubImage3D(r.TEXTURE_2D_ARRAY,nt,0,0,0,xt.width,xt.height,$.depth,dt,Et,xt.data):e.texImage3D(r.TEXTURE_2D_ARRAY,nt,mt,xt.width,xt.height,$.depth,0,dt,Et,xt.data);M.layerUpdates.size>0&&M.clearLayerUpdates()}else{It&&Xt&&e.texStorage2D(r.TEXTURE_2D,vt,mt,wt[0].width,wt[0].height);for(let nt=0,yt=wt.length;nt<yt;nt++)xt=wt[nt],M.format!==nn?dt!==null?It?B&&e.compressedTexSubImage2D(r.TEXTURE_2D,nt,0,0,xt.width,xt.height,dt,xt.data):e.compressedTexImage2D(r.TEXTURE_2D,nt,mt,xt.width,xt.height,0,xt.data):Tt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):It?B&&e.texSubImage2D(r.TEXTURE_2D,nt,0,0,xt.width,xt.height,dt,Et,xt.data):e.texImage2D(r.TEXTURE_2D,nt,mt,xt.width,xt.height,0,dt,Et,xt.data)}else if(M.isDataArrayTexture)if(It){if(Xt&&e.texStorage3D(r.TEXTURE_2D_ARRAY,vt,mt,$.width,$.height,$.depth),B)if(M.layerUpdates.size>0){let nt=Tf($.width,$.height,M.format,M.type);for(let yt of M.layerUpdates){let St=$.data.subarray(yt*nt/$.data.BYTES_PER_ELEMENT,(yt+1)*nt/$.data.BYTES_PER_ELEMENT);e.texSubImage3D(r.TEXTURE_2D_ARRAY,0,0,0,yt,$.width,$.height,1,dt,Et,St)}M.clearLayerUpdates()}else e.texSubImage3D(r.TEXTURE_2D_ARRAY,0,0,0,0,$.width,$.height,$.depth,dt,Et,$.data)}else e.texImage3D(r.TEXTURE_2D_ARRAY,0,mt,$.width,$.height,$.depth,0,dt,Et,$.data);else if(M.isData3DTexture)It?(Xt&&e.texStorage3D(r.TEXTURE_3D,vt,mt,$.width,$.height,$.depth),B&&e.texSubImage3D(r.TEXTURE_3D,0,0,0,0,$.width,$.height,$.depth,dt,Et,$.data)):e.texImage3D(r.TEXTURE_3D,0,mt,$.width,$.height,$.depth,0,dt,Et,$.data);else if(M.isFramebufferTexture){if(Xt)if(It)e.texStorage2D(r.TEXTURE_2D,vt,mt,$.width,$.height);else{let nt=$.width,yt=$.height;for(let St=0;St<vt;St++)e.texImage2D(r.TEXTURE_2D,St,mt,nt,yt,0,dt,Et,null),nt>>=1,yt>>=1}}else if(M.isHTMLTexture){if("texElementImage2D"in r){let nt=r.canvas;if(nt.hasAttribute("layoutsubtree")||nt.setAttribute("layoutsubtree","true"),$.parentNode!==nt){nt.appendChild($),f.add(M),nt.onpaint=yt=>{let St=yt.changedElements;for(let ft of f)St.includes(ft.image)&&(ft.needsUpdate=!0)},nt.requestPaint();return}if(r.texElementImage2D.length===3)r.texElementImage2D(r.TEXTURE_2D,r.RGBA8,$);else{let St=r.RGBA,ft=r.RGBA,Lt=r.UNSIGNED_BYTE;r.texElementImage2D(r.TEXTURE_2D,0,St,ft,Lt,$)}r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.LINEAR),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.CLAMP_TO_EDGE),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.CLAMP_TO_EDGE)}}else if(wt.length>0){if(It&&Xt){let nt=et(wt[0]);e.texStorage2D(r.TEXTURE_2D,vt,mt,nt.width,nt.height)}for(let nt=0,yt=wt.length;nt<yt;nt++)xt=wt[nt],It?B&&e.texSubImage2D(r.TEXTURE_2D,nt,0,0,dt,Et,xt):e.texImage2D(r.TEXTURE_2D,nt,mt,dt,Et,xt);M.generateMipmaps=!1}else if(It){if(Xt){let nt=et($);e.texStorage2D(r.TEXTURE_2D,vt,mt,nt.width,nt.height)}B&&e.texSubImage2D(r.TEXTURE_2D,0,0,0,dt,Et,$)}else e.texImage2D(r.TEXTURE_2D,0,mt,dt,Et,$);m(M)&&E(F),rt.__version=Q.version,M.onUpdate&&M.onUpdate(M)}A.__version=M.version}function Zt(A,M,L){if(M.image.length!==6)return;let F=jt(A,M),z=M.source;e.bindTexture(r.TEXTURE_CUBE_MAP,A.__webglTexture,r.TEXTURE0+L);let Q=n.get(z);if(z.version!==Q.__version||F===!0){e.activeTexture(r.TEXTURE0+L);let rt=se.getPrimaries(se.workingColorSpace),W=M.colorSpace===Je?null:se.getPrimaries(M.colorSpace),$=M.colorSpace===Je||rt===W?r.NONE:r.BROWSER_DEFAULT_WEBGL;e.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,M.flipY),e.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),e.pixelStorei(r.UNPACK_ALIGNMENT,M.unpackAlignment),e.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,$);let dt=M.isCompressedTexture||M.image[0].isCompressedTexture,Et=M.image[0]&&M.image[0].isDataTexture,mt=[];for(let ft=0;ft<6;ft++)!dt&&!Et?mt[ft]=g(M.image[ft],!0,i.maxCubemapSize):mt[ft]=Et?M.image[ft].image:M.image[ft],mt[ft]=V(M,mt[ft]);let xt=mt[0],wt=s.convert(M.format,M.colorSpace),It=s.convert(M.type),Xt=_(M.internalFormat,wt,It,M.normalized,M.colorSpace),B=M.isVideoTexture!==!0,vt=Q.__version===void 0||F===!0,nt=z.dataReady,yt=S(M,xt);te(r.TEXTURE_CUBE_MAP,M);let St;if(dt){B&&vt&&e.texStorage2D(r.TEXTURE_CUBE_MAP,yt,Xt,xt.width,xt.height);for(let ft=0;ft<6;ft++){St=mt[ft].mipmaps;for(let Lt=0;Lt<St.length;Lt++){let Ot=St[Lt];M.format!==nn?wt!==null?B?nt&&e.compressedTexSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,Lt,0,0,Ot.width,Ot.height,wt,Ot.data):e.compressedTexImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,Lt,Xt,Ot.width,Ot.height,0,Ot.data):Tt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):B?nt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,Lt,0,0,Ot.width,Ot.height,wt,It,Ot.data):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,Lt,Xt,Ot.width,Ot.height,0,wt,It,Ot.data)}}}else{if(St=M.mipmaps,B&&vt){St.length>0&&yt++;let ft=et(mt[0]);e.texStorage2D(r.TEXTURE_CUBE_MAP,yt,Xt,ft.width,ft.height)}for(let ft=0;ft<6;ft++)if(Et){B?nt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,0,0,0,mt[ft].width,mt[ft].height,wt,It,mt[ft].data):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,0,Xt,mt[ft].width,mt[ft].height,0,wt,It,mt[ft].data);for(let Lt=0;Lt<St.length;Lt++){let he=St[Lt].image[ft].image;B?nt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,Lt+1,0,0,he.width,he.height,wt,It,he.data):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,Lt+1,Xt,he.width,he.height,0,wt,It,he.data)}}else{B?nt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,0,0,0,wt,It,mt[ft]):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,0,Xt,wt,It,mt[ft]);for(let Lt=0;Lt<St.length;Lt++){let Ot=St[Lt];B?nt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,Lt+1,0,0,wt,It,Ot.image[ft]):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+ft,Lt+1,Xt,wt,It,Ot.image[ft])}}}m(M)&&E(r.TEXTURE_CUBE_MAP),Q.__version=z.version,M.onUpdate&&M.onUpdate(M)}A.__version=M.version}function Ct(A,M,L,F,z,Q){let rt=s.convert(L.format,L.colorSpace),W=s.convert(L.type),$=_(L.internalFormat,rt,W,L.normalized,L.colorSpace),dt=n.get(M),Et=n.get(L);if(Et.__renderTarget=M,!dt.__hasExternalTextures){let mt=Math.max(1,M.width>>Q),xt=Math.max(1,M.height>>Q);z===r.TEXTURE_3D||z===r.TEXTURE_2D_ARRAY?e.texImage3D(z,Q,$,mt,xt,M.depth,0,rt,W,null):e.texImage2D(z,Q,$,mt,xt,0,rt,W,null)}e.bindFramebuffer(r.FRAMEBUFFER,A),X(M)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,F,z,Et.__webglTexture,0,G(M)):(z===r.TEXTURE_2D||z>=r.TEXTURE_CUBE_MAP_POSITIVE_X&&z<=r.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&r.framebufferTexture2D(r.FRAMEBUFFER,F,z,Et.__webglTexture,Q),e.bindFramebuffer(r.FRAMEBUFFER,null)}function $t(A,M,L){if(r.bindRenderbuffer(r.RENDERBUFFER,A),M.depthBuffer){let F=M.depthTexture,z=F&&F.isDepthTexture?F.type:null,Q=y(M.stencilBuffer,z),rt=M.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;X(M)?o.renderbufferStorageMultisampleEXT(r.RENDERBUFFER,G(M),Q,M.width,M.height):L?r.renderbufferStorageMultisample(r.RENDERBUFFER,G(M),Q,M.width,M.height):r.renderbufferStorage(r.RENDERBUFFER,Q,M.width,M.height),r.framebufferRenderbuffer(r.FRAMEBUFFER,rt,r.RENDERBUFFER,A)}else{let F=M.textures;for(let z=0;z<F.length;z++){let Q=F[z],rt=s.convert(Q.format,Q.colorSpace),W=s.convert(Q.type),$=_(Q.internalFormat,rt,W,Q.normalized,Q.colorSpace);X(M)?o.renderbufferStorageMultisampleEXT(r.RENDERBUFFER,G(M),$,M.width,M.height):L?r.renderbufferStorageMultisample(r.RENDERBUFFER,G(M),$,M.width,M.height):r.renderbufferStorage(r.RENDERBUFFER,$,M.width,M.height)}}r.bindRenderbuffer(r.RENDERBUFFER,null)}function ge(A,M,L){let F=M.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(r.FRAMEBUFFER,A),!(M.depthTexture&&M.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let z=n.get(M.depthTexture);if(z.__renderTarget=M,(!z.__webglTexture||M.depthTexture.image.width!==M.width||M.depthTexture.image.height!==M.height)&&(M.depthTexture.image.width=M.width,M.depthTexture.image.height=M.height,M.depthTexture.needsUpdate=!0),F){if(z.__webglInit===void 0&&(z.__webglInit=!0,M.depthTexture.addEventListener("dispose",w)),z.__webglTexture===void 0){z.__webglTexture=r.createTexture(),e.bindTexture(r.TEXTURE_CUBE_MAP,z.__webglTexture),te(r.TEXTURE_CUBE_MAP,M.depthTexture);let dt=s.convert(M.depthTexture.format),Et=s.convert(M.depthTexture.type),mt;M.depthTexture.format===wi?mt=r.DEPTH_COMPONENT24:M.depthTexture.format===gr&&(mt=r.DEPTH24_STENCIL8);for(let xt=0;xt<6;xt++)r.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+xt,0,mt,M.width,M.height,0,dt,Et,null)}}else ut(M.depthTexture,0);let Q=z.__webglTexture,rt=G(M),W=F?r.TEXTURE_CUBE_MAP_POSITIVE_X+L:r.TEXTURE_2D,$=M.depthTexture.format===gr?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;if(M.depthTexture.format===wi)X(M)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,$,W,Q,0,rt):r.framebufferTexture2D(r.FRAMEBUFFER,$,W,Q,0);else if(M.depthTexture.format===gr)X(M)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,$,W,Q,0,rt):r.framebufferTexture2D(r.FRAMEBUFFER,$,W,Q,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function lt(A){let M=n.get(A),L=A.isWebGLCubeRenderTarget===!0;if(M.__boundDepthTexture!==A.depthTexture){let F=A.depthTexture;if(M.__depthDisposeCallback&&M.__depthDisposeCallback(),F){let z=()=>{delete M.__boundDepthTexture,delete M.__depthDisposeCallback,F.removeEventListener("dispose",z)};F.addEventListener("dispose",z),M.__depthDisposeCallback=z}M.__boundDepthTexture=F}if(A.depthTexture&&!M.__autoAllocateDepthBuffer)if(L)for(let F=0;F<6;F++)ge(M.__webglFramebuffer[F],A,F);else{let F=A.texture.mipmaps;F&&F.length>0?ge(M.__webglFramebuffer[0],A,0):ge(M.__webglFramebuffer,A,0)}else if(L){M.__webglDepthbuffer=[];for(let F=0;F<6;F++)if(e.bindFramebuffer(r.FRAMEBUFFER,M.__webglFramebuffer[F]),M.__webglDepthbuffer[F]===void 0)M.__webglDepthbuffer[F]=r.createRenderbuffer(),$t(M.__webglDepthbuffer[F],A,!1);else{let z=A.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,Q=M.__webglDepthbuffer[F];r.bindRenderbuffer(r.RENDERBUFFER,Q),r.framebufferRenderbuffer(r.FRAMEBUFFER,z,r.RENDERBUFFER,Q)}}else{let F=A.texture.mipmaps;if(F&&F.length>0?e.bindFramebuffer(r.FRAMEBUFFER,M.__webglFramebuffer[0]):e.bindFramebuffer(r.FRAMEBUFFER,M.__webglFramebuffer),M.__webglDepthbuffer===void 0)M.__webglDepthbuffer=r.createRenderbuffer(),$t(M.__webglDepthbuffer,A,!1);else{let z=A.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,Q=M.__webglDepthbuffer;r.bindRenderbuffer(r.RENDERBUFFER,Q),r.framebufferRenderbuffer(r.FRAMEBUFFER,z,r.RENDERBUFFER,Q)}}e.bindFramebuffer(r.FRAMEBUFFER,null)}function pt(A,M,L){let F=n.get(A);M!==void 0&&Ct(F.__webglFramebuffer,A,A.texture,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,0),L!==void 0&&lt(A)}function _t(A){let M=A.texture,L=n.get(A),F=n.get(M);A.addEventListener("dispose",b);let z=A.textures,Q=A.isWebGLCubeRenderTarget===!0,rt=z.length>1;if(rt||(F.__webglTexture===void 0&&(F.__webglTexture=r.createTexture()),F.__version=M.version,a.memory.textures++),Q){L.__webglFramebuffer=[];for(let W=0;W<6;W++)if(M.mipmaps&&M.mipmaps.length>0){L.__webglFramebuffer[W]=[];for(let $=0;$<M.mipmaps.length;$++)L.__webglFramebuffer[W][$]=r.createFramebuffer()}else L.__webglFramebuffer[W]=r.createFramebuffer()}else{if(M.mipmaps&&M.mipmaps.length>0){L.__webglFramebuffer=[];for(let W=0;W<M.mipmaps.length;W++)L.__webglFramebuffer[W]=r.createFramebuffer()}else L.__webglFramebuffer=r.createFramebuffer();if(rt)for(let W=0,$=z.length;W<$;W++){let dt=n.get(z[W]);dt.__webglTexture===void 0&&(dt.__webglTexture=r.createTexture(),a.memory.textures++)}if(A.samples>0&&X(A)===!1){L.__webglMultisampledFramebuffer=r.createFramebuffer(),L.__webglColorRenderbuffer=[],e.bindFramebuffer(r.FRAMEBUFFER,L.__webglMultisampledFramebuffer);for(let W=0;W<z.length;W++){let $=z[W];L.__webglColorRenderbuffer[W]=r.createRenderbuffer(),r.bindRenderbuffer(r.RENDERBUFFER,L.__webglColorRenderbuffer[W]);let dt=s.convert($.format,$.colorSpace),Et=s.convert($.type),mt=_($.internalFormat,dt,Et,$.normalized,$.colorSpace,A.isXRRenderTarget===!0),xt=G(A);r.renderbufferStorageMultisample(r.RENDERBUFFER,xt,mt,A.width,A.height),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+W,r.RENDERBUFFER,L.__webglColorRenderbuffer[W])}r.bindRenderbuffer(r.RENDERBUFFER,null),A.depthBuffer&&(L.__webglDepthRenderbuffer=r.createRenderbuffer(),$t(L.__webglDepthRenderbuffer,A,!0)),e.bindFramebuffer(r.FRAMEBUFFER,null)}}if(Q){e.bindTexture(r.TEXTURE_CUBE_MAP,F.__webglTexture),te(r.TEXTURE_CUBE_MAP,M);for(let W=0;W<6;W++)if(M.mipmaps&&M.mipmaps.length>0)for(let $=0;$<M.mipmaps.length;$++)Ct(L.__webglFramebuffer[W][$],A,M,r.COLOR_ATTACHMENT0,r.TEXTURE_CUBE_MAP_POSITIVE_X+W,$);else Ct(L.__webglFramebuffer[W],A,M,r.COLOR_ATTACHMENT0,r.TEXTURE_CUBE_MAP_POSITIVE_X+W,0);m(M)&&E(r.TEXTURE_CUBE_MAP),e.unbindTexture()}else if(rt){for(let W=0,$=z.length;W<$;W++){let dt=z[W],Et=n.get(dt),mt=r.TEXTURE_2D;(A.isWebGL3DRenderTarget||A.isWebGLArrayRenderTarget)&&(mt=A.isWebGL3DRenderTarget?r.TEXTURE_3D:r.TEXTURE_2D_ARRAY),e.bindTexture(mt,Et.__webglTexture),te(mt,dt),Ct(L.__webglFramebuffer,A,dt,r.COLOR_ATTACHMENT0+W,mt,0),m(dt)&&E(mt)}e.unbindTexture()}else{let W=r.TEXTURE_2D;if((A.isWebGL3DRenderTarget||A.isWebGLArrayRenderTarget)&&(W=A.isWebGL3DRenderTarget?r.TEXTURE_3D:r.TEXTURE_2D_ARRAY),e.bindTexture(W,F.__webglTexture),te(W,M),M.mipmaps&&M.mipmaps.length>0)for(let $=0;$<M.mipmaps.length;$++)Ct(L.__webglFramebuffer[$],A,M,r.COLOR_ATTACHMENT0,W,$);else Ct(L.__webglFramebuffer,A,M,r.COLOR_ATTACHMENT0,W,0);m(M)&&E(W),e.unbindTexture()}A.depthBuffer&&lt(A)}function gt(A){let M=A.textures;for(let L=0,F=M.length;L<F;L++){let z=M[L];if(m(z)){let Q=x(A),rt=n.get(z).__webglTexture;e.bindTexture(Q,rt),E(Q),e.unbindTexture()}}}let bt=[],qt=[];function Wt(A){if(A.samples>0){if(X(A)===!1){let M=A.textures,L=A.width,F=A.height,z=r.COLOR_BUFFER_BIT,Q=A.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,rt=n.get(A),W=M.length>1;if(W)for(let dt=0;dt<M.length;dt++)e.bindFramebuffer(r.FRAMEBUFFER,rt.__webglMultisampledFramebuffer),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+dt,r.RENDERBUFFER,null),e.bindFramebuffer(r.FRAMEBUFFER,rt.__webglFramebuffer),r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0+dt,r.TEXTURE_2D,null,0);e.bindFramebuffer(r.READ_FRAMEBUFFER,rt.__webglMultisampledFramebuffer);let $=A.texture.mipmaps;$&&$.length>0?e.bindFramebuffer(r.DRAW_FRAMEBUFFER,rt.__webglFramebuffer[0]):e.bindFramebuffer(r.DRAW_FRAMEBUFFER,rt.__webglFramebuffer);for(let dt=0;dt<M.length;dt++){if(A.resolveDepthBuffer&&(A.depthBuffer&&(z|=r.DEPTH_BUFFER_BIT),A.stencilBuffer&&A.resolveStencilBuffer&&(z|=r.STENCIL_BUFFER_BIT)),W){r.framebufferRenderbuffer(r.READ_FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.RENDERBUFFER,rt.__webglColorRenderbuffer[dt]);let Et=n.get(M[dt]).__webglTexture;r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,Et,0)}r.blitFramebuffer(0,0,L,F,0,0,L,F,z,r.NEAREST),l===!0&&(bt.length=0,qt.length=0,bt.push(r.COLOR_ATTACHMENT0+dt),A.depthBuffer&&A.storeMultisampledDepthBuffer===!1&&(bt.push(Q),qt.push(Q),r.invalidateFramebuffer(r.DRAW_FRAMEBUFFER,qt)),r.invalidateFramebuffer(r.READ_FRAMEBUFFER,bt))}if(e.bindFramebuffer(r.READ_FRAMEBUFFER,null),e.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),W)for(let dt=0;dt<M.length;dt++){e.bindFramebuffer(r.FRAMEBUFFER,rt.__webglMultisampledFramebuffer),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+dt,r.RENDERBUFFER,rt.__webglColorRenderbuffer[dt]);let Et=n.get(M[dt]).__webglTexture;e.bindFramebuffer(r.FRAMEBUFFER,rt.__webglFramebuffer),r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0+dt,r.TEXTURE_2D,Et,0)}e.bindFramebuffer(r.DRAW_FRAMEBUFFER,rt.__webglMultisampledFramebuffer)}else if(A.depthBuffer&&A.storeMultisampledDepthBuffer===!1&&l){let M=A.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;r.invalidateFramebuffer(r.DRAW_FRAMEBUFFER,[M])}}}function G(A){return Math.min(i.maxSamples,A.samples)}function X(A){let M=n.get(A);return A.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&M.__useRenderToTexture!==!1}function C(A){let M=a.render.frame;h.get(A)!==M&&(h.set(A,M),A.update())}function V(A,M){let L=A.colorSpace,F=A.format,z=A.type;return A.isCompressedTexture===!0||A.isVideoTexture===!0||L!==lr&&L!==Je&&(se.getTransfer(L)===pe?(F!==nn||z!==ln)&&Tt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):kt("WebGLTextures: Unsupported texture color space:",L)),M}function et(A){return typeof HTMLImageElement<"u"&&A instanceof HTMLImageElement?(c.width=A.naturalWidth||A.width,c.height=A.naturalHeight||A.height):typeof VideoFrame<"u"&&A instanceof VideoFrame?(c.width=A.displayWidth,c.height=A.displayHeight):(c.width=A.width,c.height=A.height),c}this.allocateTextureUnit=J,this.resetTextureUnits=O,this.getTextureUnits=N,this.setTextureUnits=k,this.setTexture2D=ut,this.setTexture2DArray=j,this.setTexture3D=at,this.setTextureCube=ot,this.rebindTextures=pt,this.setupRenderTarget=_t,this.updateRenderTargetMipmap=gt,this.updateMultisampleRenderTarget=Wt,this.setupDepthRenderbuffer=lt,this.setupFrameBufferTexture=Ct,this.useMultisampledRTT=X,this.isReversedDepthBuffer=function(){return e.buffers.depth.getReversed()}}function G_(r,t){function e(n,i=Je){let s,a=se.getTransfer(i);if(n===ln)return r.UNSIGNED_BYTE;if(n===rc)return r.UNSIGNED_SHORT_4_4_4_4;if(n===sc)return r.UNSIGNED_SHORT_5_5_5_1;if(n===vf)return r.UNSIGNED_INT_5_9_9_9_REV;if(n===yf)return r.UNSIGNED_INT_10F_11F_11F_REV;if(n===_f)return r.BYTE;if(n===xf)return r.SHORT;if(n===Us)return r.UNSIGNED_SHORT;if(n===ic)return r.INT;if(n===ii)return r.UNSIGNED_INT;if(n===en)return r.FLOAT;if(n===sn)return r.HALF_FLOAT;if(n===Mf)return r.ALPHA;if(n===Sf)return r.RGB;if(n===nn)return r.RGBA;if(n===wi)return r.DEPTH_COMPONENT;if(n===gr)return r.DEPTH_STENCIL;if(n===ac)return r.RED;if(n===ro)return r.RED_INTEGER;if(n===_r)return r.RG;if(n===oc)return r.RG_INTEGER;if(n===lc)return r.RGBA_INTEGER;if(n===so||n===ao||n===oo||n===lo)if(a===pe)if(s=t.get("WEBGL_compressed_texture_s3tc_srgb"),s!==null){if(n===so)return s.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===ao)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===oo)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===lo)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(s=t.get("WEBGL_compressed_texture_s3tc"),s!==null){if(n===so)return s.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===ao)return s.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===oo)return s.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===lo)return s.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===cc||n===hc||n===uc||n===fc)if(s=t.get("WEBGL_compressed_texture_pvrtc"),s!==null){if(n===cc)return s.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===hc)return s.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===uc)return s.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===fc)return s.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===dc||n===pc||n===mc||n===gc||n===_c||n===co||n===xc)if(s=t.get("WEBGL_compressed_texture_etc"),s!==null){if(n===dc||n===pc)return a===pe?s.COMPRESSED_SRGB8_ETC2:s.COMPRESSED_RGB8_ETC2;if(n===mc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:s.COMPRESSED_RGBA8_ETC2_EAC;if(n===gc)return s.COMPRESSED_R11_EAC;if(n===_c)return s.COMPRESSED_SIGNED_R11_EAC;if(n===co)return s.COMPRESSED_RG11_EAC;if(n===xc)return s.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===vc||n===yc||n===Mc||n===Sc||n===bc||n===Ec||n===wc||n===Tc||n===Ac||n===Rc||n===Cc||n===Pc||n===Ic||n===Lc)if(s=t.get("WEBGL_compressed_texture_astc"),s!==null){if(n===vc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:s.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===yc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:s.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===Mc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:s.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===Sc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:s.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===bc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:s.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===Ec)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:s.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===wc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:s.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===Tc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:s.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Ac)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:s.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===Rc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:s.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===Cc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:s.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===Pc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:s.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===Ic)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:s.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Lc)return a===pe?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:s.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Dc||n===Nc||n===Fc)if(s=t.get("EXT_texture_compression_bptc"),s!==null){if(n===Dc)return a===pe?s.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:s.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===Nc)return s.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Fc)return s.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===Uc||n===Oc||n===ho||n===Bc)if(s=t.get("EXT_texture_compression_rgtc"),s!==null){if(n===Uc)return s.COMPRESSED_RED_RGTC1_EXT;if(n===Oc)return s.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===ho)return s.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===Bc)return s.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===Os?r.UNSIGNED_INT_24_8:r[n]!==void 0?r[n]:null}return{convert:e}}var DE=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,NE=`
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

}`,nm=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let n=new Ia(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=n}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,n=new Te({vertexShader:DE,fragmentShader:NE,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new ne(new ei(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},im=class extends qn{constructor(t,e){super();let n=this,i=null,s=1,a=null,o="local-floor",l=1,c=null,h=null,f=null,u=null,d=null,p=null,v=typeof XRWebGLBinding<"u",g=new nm,m={},E=e.getContextAttributes(),x=null,_=null,y=[],S=[],w=new it,b=null,T=null,P=new Ge;P.viewport=new ce;let D=new Ge;D.viewport=new ce;let U=[P,D],O=new Kl,N=null,k=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(tt){let st=y[tt];return st===void 0&&(st=new _s,y[tt]=st),st.getTargetRaySpace()},this.getControllerGrip=function(tt){let st=y[tt];return st===void 0&&(st=new _s,y[tt]=st),st.getGripSpace()},this.getHand=function(tt){let st=y[tt];return st===void 0&&(st=new _s,y[tt]=st),st.getHandSpace()};function J(tt){let st=S.indexOf(tt.inputSource);if(st===-1)return;let Mt=y[st];Mt!==void 0&&(Mt.update(tt.inputSource,tt.frame,c||a),Mt.dispatchEvent({type:tt.type,data:tt.inputSource}))}function Z(){i.removeEventListener("select",J),i.removeEventListener("selectstart",J),i.removeEventListener("selectend",J),i.removeEventListener("squeeze",J),i.removeEventListener("squeezestart",J),i.removeEventListener("squeezeend",J),i.removeEventListener("end",Z),i.removeEventListener("inputsourceschange",ut);for(let tt=0;tt<y.length;tt++){let st=S[tt];st!==null&&(S[tt]=null,y[tt].disconnect(st))}N=null,k=null,g.reset();for(let tt in m)delete m[tt];if(t.setRenderTarget(x),d=null,u=null,f=null,i=null,_=null,jt.stop(),n.isPresenting=!1,t.setPixelRatio(b),t.setSize(w.width,w.height,!1),T!==null){let tt=T.camera;tt.fov=T.fov,tt.zoom=T.zoom,tt.updateProjectionMatrix(),T=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(tt){s=tt,n.isPresenting===!0&&Tt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(tt){o=tt,n.isPresenting===!0&&Tt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(tt){c=tt},this.getBaseLayer=function(){return u!==null?u:d},this.getBinding=function(){return f===null&&v&&(f=new XRWebGLBinding(i,e)),f},this.getFrame=function(){return p},this.getSession=function(){return i},this.setSession=async function(tt){if(i=tt,i!==null){if(x=t.getRenderTarget(),i.addEventListener("select",J),i.addEventListener("selectstart",J),i.addEventListener("selectend",J),i.addEventListener("squeeze",J),i.addEventListener("squeezestart",J),i.addEventListener("squeezeend",J),i.addEventListener("end",Z),i.addEventListener("inputsourceschange",ut),E.xrCompatible!==!0&&await e.makeXRCompatible(),b=t.getPixelRatio(),t.getSize(w),v&&"createProjectionLayer"in XRWebGLBinding.prototype){let Mt=null,Zt=null,Ct=null;E.depth&&(Ct=E.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,Mt=E.stencil?gr:wi,Zt=E.stencil?Os:ii);let $t={colorFormat:e.RGBA8,depthFormat:Ct,scaleFactor:s};f=this.getBinding(),u=f.createProjectionLayer($t),i.updateRenderState({layers:[u]}),t.setPixelRatio(1),t.setSize(u.textureWidth,u.textureHeight,!1),_=new Ie(u.textureWidth,u.textureHeight,{format:nn,type:ln,depthTexture:new Ci(u.textureWidth,u.textureHeight,Zt,void 0,void 0,void 0,void 0,void 0,void 0,Mt),stencilBuffer:E.stencil,colorSpace:t.outputColorSpace,samples:E.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}else{let Mt={antialias:E.antialias,alpha:!0,depth:E.depth,stencil:E.stencil,framebufferScaleFactor:s};d=new XRWebGLLayer(i,e,Mt),i.updateRenderState({baseLayer:d}),t.setPixelRatio(1),t.setSize(d.framebufferWidth,d.framebufferHeight,!1),_=new Ie(d.framebufferWidth,d.framebufferHeight,{format:nn,type:ln,colorSpace:t.outputColorSpace,stencilBuffer:E.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}_.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await i.requestReferenceSpace(o),jt.setContext(i),jt.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(i!==null)return i.environmentBlendMode},this.getDepthTexture=function(){return g.getDepthTexture()};function ut(tt){for(let st=0;st<tt.removed.length;st++){let Mt=tt.removed[st],Zt=S.indexOf(Mt);Zt>=0&&(S[Zt]=null,y[Zt].disconnect(Mt))}for(let st=0;st<tt.added.length;st++){let Mt=tt.added[st],Zt=S.indexOf(Mt);if(Zt===-1){for(let $t=0;$t<y.length;$t++)if($t>=S.length){S.push(Mt),Zt=$t;break}else if(S[$t]===null){S[$t]=Mt,Zt=$t;break}if(Zt===-1)break}let Ct=y[Zt];Ct&&Ct.connect(Mt)}}let j=new I,at=new I;function ot(tt,st,Mt){j.setFromMatrixPosition(st.matrixWorld),at.setFromMatrixPosition(Mt.matrixWorld);let Zt=j.distanceTo(at),Ct=st.projectionMatrix.elements,$t=Mt.projectionMatrix.elements,ge=Ct[14]/(Ct[10]-1),lt=Ct[14]/(Ct[10]+1),pt=(Ct[9]+1)/Ct[5],_t=(Ct[9]-1)/Ct[5],gt=(Ct[8]-1)/Ct[0],bt=($t[8]+1)/$t[0],qt=ge*gt,Wt=ge*bt,G=Zt/(-gt+bt),X=G*-gt;if(st.matrixWorld.decompose(tt.position,tt.quaternion,tt.scale),tt.translateX(X),tt.translateZ(G),tt.matrixWorld.compose(tt.position,tt.quaternion,tt.scale),tt.matrixWorldInverse.copy(tt.matrixWorld).invert(),Ct[10]===-1)tt.projectionMatrix.copy(st.projectionMatrix),tt.projectionMatrixInverse.copy(st.projectionMatrixInverse);else{let C=ge+G,V=lt+G,et=qt-X,A=Wt+(Zt-X),M=pt*lt/V*C,L=_t*lt/V*C;tt.projectionMatrix.makePerspective(et,A,M,L,C,V),tt.projectionMatrixInverse.copy(tt.projectionMatrix).invert()}}function Ht(tt,st){st===null?tt.matrixWorld.copy(tt.matrix):tt.matrixWorld.multiplyMatrices(st.matrixWorld,tt.matrix),tt.matrixWorldInverse.copy(tt.matrixWorld).invert()}this.updateCamera=function(tt){if(i===null)return;let st=tt.near,Mt=tt.far;g.texture!==null&&(g.depthNear>0&&(st=g.depthNear),g.depthFar>0&&(Mt=g.depthFar)),O.near=D.near=P.near=st,O.far=D.far=P.far=Mt,(N!==O.near||k!==O.far)&&(i.updateRenderState({depthNear:O.near,depthFar:O.far}),N=O.near,k=O.far),O.layers.mask=tt.layers.mask|6,P.layers.mask=O.layers.mask&-5,D.layers.mask=O.layers.mask&-3;let Zt=tt.parent,Ct=O.cameras;Ht(O,Zt);for(let $t=0;$t<Ct.length;$t++)Ht(Ct[$t],Zt);Ct.length===2?ot(O,P,D):O.projectionMatrix.copy(P.projectionMatrix),T===null&&tt.isPerspectiveCamera&&(T={camera:tt,fov:tt.fov,zoom:tt.zoom}),Ft(tt,O,Zt)};function Ft(tt,st,Mt){Mt===null?tt.matrix.copy(st.matrixWorld):(tt.matrix.copy(Mt.matrixWorld),tt.matrix.invert(),tt.matrix.multiply(st.matrixWorld)),tt.matrix.decompose(tt.position,tt.quaternion,tt.scale),tt.updateMatrixWorld(!0),tt.projectionMatrix.copy(st.projectionMatrix),tt.projectionMatrixInverse.copy(st.projectionMatrixInverse),tt.isPerspectiveCamera&&(tt.fov=ps*2*Math.atan(1/tt.projectionMatrix.elements[5]),tt.zoom=1)}this.getCamera=function(){return O},this.getFoveation=function(){if(!(u===null&&d===null))return l},this.setFoveation=function(tt){l=tt,u!==null&&(u.fixedFoveation=tt),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=tt)},this.hasDepthSensing=function(){return g.texture!==null},this.getDepthSensingMesh=function(){return g.getMesh(O)},this.getCameraTexture=function(tt){return m[tt]};let fe=null;function te(tt,st){if(h=st.getViewerPose(c||a),p=st,h!==null){let Mt=h.views;d!==null&&(t.setRenderTargetFramebuffer(_,d.framebuffer),t.setRenderTarget(_));let Zt=!1;Mt.length!==O.cameras.length&&(O.cameras.length=0,Zt=!0);for(let lt=0;lt<Mt.length;lt++){let pt=Mt[lt],_t=null;if(d!==null)_t=d.getViewport(pt);else{let bt=f.getViewSubImage(u,pt);_t=bt.viewport,lt===0&&(t.setRenderTargetTextures(_,bt.colorTexture,bt.depthStencilTexture),t.setRenderTarget(_))}let gt=U[lt];gt===void 0&&(gt=new Ge,gt.layers.enable(lt),gt.viewport=new ce,U[lt]=gt),gt.matrix.fromArray(pt.transform.matrix),gt.matrix.decompose(gt.position,gt.quaternion,gt.scale),gt.projectionMatrix.fromArray(pt.projectionMatrix),gt.projectionMatrixInverse.copy(gt.projectionMatrix).invert(),gt.viewport.set(_t.x,_t.y,_t.width,_t.height),lt===0&&(O.matrix.copy(gt.matrix),O.matrix.decompose(O.position,O.quaternion,O.scale)),Zt===!0&&O.cameras.push(gt)}let Ct=i.enabledFeatures;if(Ct&&Ct.includes("depth-sensing")&&i.depthUsage=="gpu-optimized"&&v){f=n.getBinding();let lt=f.getDepthInformation(Mt[0]);lt&&lt.isValid&&lt.texture&&g.init(lt,i.renderState)}if(Ct&&Ct.includes("camera-access")&&v){t.state.unbindTexture(),f=n.getBinding();for(let lt=0;lt<Mt.length;lt++){let pt=Mt[lt].camera;if(pt){let _t=m[pt];_t||(_t=new Ia,m[pt]=_t);let gt=f.getCameraImage(pt);_t.sourceTexture=gt}}}}for(let Mt=0;Mt<y.length;Mt++){let Zt=S[Mt],Ct=y[Mt];Zt!==null&&Ct!==void 0&&Ct.update(Zt,st,c||a)}fe&&fe(tt,st),st.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:st}),p=null}let jt=new U_;jt.setAnimationLoop(te),this.setAnimationLoop=function(tt){fe=tt},this.dispose=function(){}}},FE=new Gt,V_=new Qt;V_.set(-1,0,0,0,1,0,0,0,1);function UE(r,t){function e(g,m){g.matrixAutoUpdate===!0&&g.updateMatrix(),m.value.copy(g.matrix)}function n(g,m){m.color.getRGB(g.fogColor.value,Np(r)),m.isFog?(g.fogNear.value=m.near,g.fogFar.value=m.far):m.isFogExp2&&(g.fogDensity.value=m.density)}function i(g,m,E,x,_){m.isNodeMaterial?m.uniformsNeedUpdate=!1:m.isMeshBasicMaterial?s(g,m):m.isMeshLambertMaterial?(s(g,m),m.envMap&&(g.envMapIntensity.value=m.envMapIntensity)):m.isMeshToonMaterial?(s(g,m),f(g,m)):m.isMeshPhongMaterial?(s(g,m),h(g,m),m.envMap&&(g.envMapIntensity.value=m.envMapIntensity)):m.isMeshStandardMaterial?(s(g,m),u(g,m),m.isMeshPhysicalMaterial&&d(g,m,_)):m.isMeshMatcapMaterial?(s(g,m),p(g,m)):m.isMeshDepthMaterial?s(g,m):m.isMeshDistanceMaterial?(s(g,m),v(g,m)):m.isMeshNormalMaterial?s(g,m):m.isLineBasicMaterial?(a(g,m),m.isLineDashedMaterial&&o(g,m)):m.isPointsMaterial?l(g,m,E,x):m.isSpriteMaterial?c(g,m):m.isShadowMaterial?(g.color.value.copy(m.color),g.opacity.value=m.opacity):m.isShaderMaterial&&(m.uniformsNeedUpdate=!1)}function s(g,m){g.opacity.value=m.opacity,m.color&&g.diffuse.value.copy(m.color),m.emissive&&g.emissive.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity),m.map&&(g.map.value=m.map,e(m.map,g.mapTransform)),m.alphaMap&&(g.alphaMap.value=m.alphaMap,e(m.alphaMap,g.alphaMapTransform)),m.bumpMap&&(g.bumpMap.value=m.bumpMap,e(m.bumpMap,g.bumpMapTransform),g.bumpScale.value=m.bumpScale,m.side===on&&(g.bumpScale.value*=-1)),m.normalMap&&(g.normalMap.value=m.normalMap,e(m.normalMap,g.normalMapTransform),g.normalScale.value.copy(m.normalScale),m.side===on&&g.normalScale.value.negate()),m.displacementMap&&(g.displacementMap.value=m.displacementMap,e(m.displacementMap,g.displacementMapTransform),g.displacementScale.value=m.displacementScale,g.displacementBias.value=m.displacementBias),m.emissiveMap&&(g.emissiveMap.value=m.emissiveMap,e(m.emissiveMap,g.emissiveMapTransform)),m.specularMap&&(g.specularMap.value=m.specularMap,e(m.specularMap,g.specularMapTransform)),m.alphaTest>0&&(g.alphaTest.value=m.alphaTest);let E=t.get(m),x=E.envMap,_=E.envMapRotation;x&&(g.envMap.value=x,g.envMapRotation.value.setFromMatrix4(FE.makeRotationFromEuler(_)).transpose(),x.isCubeTexture&&x.isRenderTargetTexture===!1&&g.envMapRotation.value.premultiply(V_),g.reflectivity.value=m.reflectivity,g.ior.value=m.ior,g.refractionRatio.value=m.refractionRatio),m.lightMap&&(g.lightMap.value=m.lightMap,g.lightMapIntensity.value=m.lightMapIntensity,e(m.lightMap,g.lightMapTransform)),m.aoMap&&(g.aoMap.value=m.aoMap,g.aoMapIntensity.value=m.aoMapIntensity,e(m.aoMap,g.aoMapTransform))}function a(g,m){g.diffuse.value.copy(m.color),g.opacity.value=m.opacity,m.map&&(g.map.value=m.map,e(m.map,g.mapTransform))}function o(g,m){g.dashSize.value=m.dashSize,g.totalSize.value=m.dashSize+m.gapSize,g.scale.value=m.scale}function l(g,m,E,x){g.diffuse.value.copy(m.color),g.opacity.value=m.opacity,g.size.value=m.size*E,g.scale.value=x*.5,m.map&&(g.map.value=m.map,e(m.map,g.uvTransform)),m.alphaMap&&(g.alphaMap.value=m.alphaMap,e(m.alphaMap,g.alphaMapTransform)),m.alphaTest>0&&(g.alphaTest.value=m.alphaTest)}function c(g,m){g.diffuse.value.copy(m.color),g.opacity.value=m.opacity,g.rotation.value=m.rotation,m.map&&(g.map.value=m.map,e(m.map,g.mapTransform)),m.alphaMap&&(g.alphaMap.value=m.alphaMap,e(m.alphaMap,g.alphaMapTransform)),m.alphaTest>0&&(g.alphaTest.value=m.alphaTest)}function h(g,m){g.specular.value.copy(m.specular),g.shininess.value=Math.max(m.shininess,1e-4)}function f(g,m){m.gradientMap&&(g.gradientMap.value=m.gradientMap)}function u(g,m){g.metalness.value=m.metalness,m.metalnessMap&&(g.metalnessMap.value=m.metalnessMap,e(m.metalnessMap,g.metalnessMapTransform)),g.roughness.value=m.roughness,m.roughnessMap&&(g.roughnessMap.value=m.roughnessMap,e(m.roughnessMap,g.roughnessMapTransform)),m.envMap&&(g.envMapIntensity.value=m.envMapIntensity)}function d(g,m,E){g.ior.value=m.ior,m.sheen>0&&(g.sheenColor.value.copy(m.sheenColor).multiplyScalar(m.sheen),g.sheenRoughness.value=m.sheenRoughness,m.sheenColorMap&&(g.sheenColorMap.value=m.sheenColorMap,e(m.sheenColorMap,g.sheenColorMapTransform)),m.sheenRoughnessMap&&(g.sheenRoughnessMap.value=m.sheenRoughnessMap,e(m.sheenRoughnessMap,g.sheenRoughnessMapTransform))),m.clearcoat>0&&(g.clearcoat.value=m.clearcoat,g.clearcoatRoughness.value=m.clearcoatRoughness,m.clearcoatMap&&(g.clearcoatMap.value=m.clearcoatMap,e(m.clearcoatMap,g.clearcoatMapTransform)),m.clearcoatRoughnessMap&&(g.clearcoatRoughnessMap.value=m.clearcoatRoughnessMap,e(m.clearcoatRoughnessMap,g.clearcoatRoughnessMapTransform)),m.clearcoatNormalMap&&(g.clearcoatNormalMap.value=m.clearcoatNormalMap,e(m.clearcoatNormalMap,g.clearcoatNormalMapTransform),g.clearcoatNormalScale.value.copy(m.clearcoatNormalScale),m.side===on&&g.clearcoatNormalScale.value.negate())),m.dispersion>0&&(g.dispersion.value=m.dispersion),m.retroreflectivity>0&&(g.retroreflectivity.value=m.retroreflectivity),m.iridescence>0&&(g.iridescence.value=m.iridescence,g.iridescenceIOR.value=m.iridescenceIOR,g.iridescenceThicknessMinimum.value=m.iridescenceThicknessRange[0],g.iridescenceThicknessMaximum.value=m.iridescenceThicknessRange[1],m.iridescenceMap&&(g.iridescenceMap.value=m.iridescenceMap,e(m.iridescenceMap,g.iridescenceMapTransform)),m.iridescenceThicknessMap&&(g.iridescenceThicknessMap.value=m.iridescenceThicknessMap,e(m.iridescenceThicknessMap,g.iridescenceThicknessMapTransform))),m.transmission>0&&(g.transmission.value=m.transmission,g.transmissionSamplerMap.value=E.texture,g.transmissionSamplerSize.value.set(E.width,E.height),m.transmissionMap&&(g.transmissionMap.value=m.transmissionMap,e(m.transmissionMap,g.transmissionMapTransform)),g.thickness.value=m.thickness,m.thicknessMap&&(g.thicknessMap.value=m.thicknessMap,e(m.thicknessMap,g.thicknessMapTransform)),g.attenuationDistance.value=m.attenuationDistance,g.attenuationColor.value.copy(m.attenuationColor)),m.anisotropy>0&&(g.anisotropyVector.value.set(m.anisotropy*Math.cos(m.anisotropyRotation),m.anisotropy*Math.sin(m.anisotropyRotation)),m.anisotropyMap&&(g.anisotropyMap.value=m.anisotropyMap,e(m.anisotropyMap,g.anisotropyMapTransform))),g.specularIntensity.value=m.specularIntensity,g.specularColor.value.copy(m.specularColor),m.specularColorMap&&(g.specularColorMap.value=m.specularColorMap,e(m.specularColorMap,g.specularColorMapTransform)),m.specularIntensityMap&&(g.specularIntensityMap.value=m.specularIntensityMap,e(m.specularIntensityMap,g.specularIntensityMapTransform))}function p(g,m){m.matcap&&(g.matcap.value=m.matcap)}function v(g,m){let E=t.get(m).light;g.referencePosition.value.setFromMatrixPosition(E.matrixWorld),g.nearDistance.value=E.shadow.camera.near,g.farDistance.value=E.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:i}}function OE(r,t,e,n){let i={},s={},a=[],o=r.getParameter(r.MAX_UNIFORM_BUFFER_BINDINGS);function l(_,y){let S=y.program;n.uniformBlockBinding(_,S)}function c(_,y){let S=i[_.id];S===void 0&&(g(_),S=h(_),i[_.id]=S,_.addEventListener("dispose",E));let w=y.program;n.updateUBOMapping(_,w);let b=t.render.frame;s[_.id]!==b&&(u(_),s[_.id]=b)}function h(_){let y=f();_.__bindingPointIndex=y;let S=r.createBuffer(),w=_.__size,b=_.usage;return r.bindBuffer(r.UNIFORM_BUFFER,S),r.bufferData(r.UNIFORM_BUFFER,w,b),r.bindBuffer(r.UNIFORM_BUFFER,null),r.bindBufferBase(r.UNIFORM_BUFFER,y,S),S}function f(){for(let _=0;_<o;_++)if(a.indexOf(_)===-1)return a.push(_),_;return kt("WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function u(_){let y=i[_.id],S=_.uniforms,w=_.__cache;r.bindBuffer(r.UNIFORM_BUFFER,y);for(let b=0,T=S.length;b<T;b++){let P=S[b];if(Array.isArray(P))for(let D=0,U=P.length;D<U;D++)d(P[D],b,D,w);else d(P,b,0,w)}r.bindBuffer(r.UNIFORM_BUFFER,null)}function d(_,y,S,w){if(v(_,y,S,w)===!0){let b=_.__offset,T=_.value;if(Array.isArray(T)){let P=0;for(let D=0;D<T.length;D++){let U=T[D],O=m(U);p(U,_.__data,P),typeof U!="number"&&typeof U!="boolean"&&!U.isMatrix3&&!ArrayBuffer.isView(U)&&(P+=O.storage/Float32Array.BYTES_PER_ELEMENT)}}else p(T,_.__data,0);r.bufferSubData(r.UNIFORM_BUFFER,b,_.__data)}}function p(_,y,S){typeof _=="number"||typeof _=="boolean"?y[0]=_:_.isMatrix3?(y[0]=_.elements[0],y[1]=_.elements[1],y[2]=_.elements[2],y[3]=0,y[4]=_.elements[3],y[5]=_.elements[4],y[6]=_.elements[5],y[7]=0,y[8]=_.elements[6],y[9]=_.elements[7],y[10]=_.elements[8],y[11]=0):ArrayBuffer.isView(_)?y.set(new _.constructor(_.buffer,_.byteOffset,y.length)):_.toArray(y,S)}function v(_,y,S,w){let b=_.value,T=y+"_"+S;if(w[T]===void 0)return typeof b=="number"||typeof b=="boolean"?w[T]=b:ArrayBuffer.isView(b)?w[T]=b.slice():w[T]=b.clone(),!0;{let P=w[T];if(typeof b=="number"||typeof b=="boolean"){if(P!==b)return w[T]=b,!0}else{if(ArrayBuffer.isView(b))return!0;if(P.equals(b)===!1)return P.copy(b),!0}}return!1}function g(_){let y=_.uniforms,S=0,w=16;for(let T=0,P=y.length;T<P;T++){let D=Array.isArray(y[T])?y[T]:[y[T]];for(let U=0,O=D.length;U<O;U++){let N=D[U],k=Array.isArray(N.value)?N.value:[N.value];for(let J=0,Z=k.length;J<Z;J++){let ut=k[J],j=m(ut),at=S%w,ot=at%j.boundary,Ht=at+ot;S+=ot,Ht!==0&&w-Ht<j.storage&&(S+=w-Ht),N.__data=new Float32Array(j.storage/Float32Array.BYTES_PER_ELEMENT),N.__offset=S,S+=j.storage}}}let b=S%w;return b>0&&(S+=w-b),_.__size=S,_.__cache={},this}function m(_){let y={boundary:0,storage:0};return typeof _=="number"||typeof _=="boolean"?(y.boundary=4,y.storage=4):_.isVector2?(y.boundary=8,y.storage=8):_.isVector3||_.isColor?(y.boundary=16,y.storage=12):_.isVector4?(y.boundary=16,y.storage=16):_.isMatrix3?(y.boundary=48,y.storage=48):_.isMatrix4?(y.boundary=64,y.storage=64):_.isTexture?Tt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(_)?(y.boundary=16,y.storage=_.byteLength):Tt("WebGLRenderer: Unsupported uniform value type.",_),y}function E(_){let y=_.target;y.removeEventListener("dispose",E);let S=a.indexOf(y.__bindingPointIndex);a.splice(S,1),r.deleteBuffer(i[y.id]),delete i[y.id],delete s[y.id]}function x(){for(let _ in i)r.deleteBuffer(i[_]);a=[],i={},s={}}return{bind:l,update:c,dispose:x}}var BE=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),$i=null;function zE(){return $i===null&&($i=new xn(BE,16,16,_r,sn),$i.name="DFG_LUT",$i.minFilter=ye,$i.magFilter=ye,$i.wrapS=Un,$i.wrapT=Un,$i.generateMipmaps=!1,$i.needsUpdate=!0),$i}var Yc=class{constructor(t={}){let{canvas:e=Ip(),context:n=null,depth:i=!0,stencil:s=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:f=!1,reversedDepthBuffer:u=!1,outputBufferType:d=ln}=t;this.isWebGLRenderer=!0;let p;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=n.getContextAttributes().alpha}else p=a;let v=d,g=new Set([lc,oc,ro]),m=new Set([ln,ii,Us,Os,rc,sc]),E=new Uint32Array(4),x=new Int32Array(4),_=new I,y=null,S=null,w=[],b=[],T=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=gi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let P=this,D=!1,U=null,O=null,N=null,k=null;this._outputColorSpace=De;let J=0,Z=0,ut=null,j=-1,at=null,ot=new ce,Ht=new ce,Ft=null,fe=new ct(0),te=0,jt=e.width,tt=e.height,st=1,Mt=null,Zt=null,Ct=new ce(0,0,jt,tt),$t=new ce(0,0,jt,tt),ge=!1,lt=new Vi,pt=!1,_t=!1,gt=new Gt,bt=new I,qt=new ce,Wt={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},G=!1;function X(){return ut===null?st:1}let C=n;function V(R,H){return e.getContext(R,H)}let et,A,M,L,F,z,Q,rt,W,$,dt,Et,mt,xt,wt,It,Xt,B,vt,nt,yt,St,ft;try{let R={alpha:!0,depth:i,stencil:s,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:f};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"186"}`),e.addEventListener("webglcontextlost",he,!1),e.addEventListener("webglcontextrestored",ie,!1),e.addEventListener("webglcontextcreationerror",_n,!1),C===null){let H="webgl2";if(C=V(H,R),C===null)throw V(H)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Lt()}catch(R){throw e.removeEventListener("webglcontextlost",he,!1),e.removeEventListener("webglcontextrestored",ie,!1),e.removeEventListener("webglcontextcreationerror",_n,!1),kt("WebGLRenderer: "+R.message),R}function Lt(){et=new YS(C),et.init(),yt=new G_(C,et),A=new OS(C,et,t,yt),M=new IE(C,et),A.reversedDepthBuffer&&u&&M.buffers.depth.setReversed(!0),O=C.createFramebuffer(),N=C.createFramebuffer(),k=C.createFramebuffer(),L=new JS(C),F=new _E,z=new LE(C,et,M,F,A,yt,L),Q=new qS(P),rt=new jy(C),St=new FS(C,rt),W=new ZS(C,rt,L,St),$=new jS(C,W,rt,St,L),B=new KS(C,A,z),wt=new BS(F),dt=new gE(P,Q,et,A,St,wt),Et=new UE(P,F),mt=new vE,xt=new wE(et),Xt=new NS(P,Q,M,$,p,l),It=new PE(P,$,A),ft=new OE(C,L,A,M),vt=new US(C,et,L),nt=new $S(C,et,L),L.programs=dt.programs,P.capabilities=A,P.extensions=et,P.properties=F,P.renderLists=mt,P.shadowMap=It,P.state=M,P.info=L}v!==ln&&(T=new tb(v,e.width,e.height,o,i,s));let Ot=new im(P,C);this.xr=Ot,this.getContext=function(){return C},this.getContextAttributes=function(){return C.getContextAttributes()},this.forceContextLoss=function(){let R=et.get("WEBGL_lose_context");R&&R.loseContext()},this.forceContextRestore=function(){let R=et.get("WEBGL_lose_context");R&&R.restoreContext()},this.getPixelRatio=function(){return st},this.setPixelRatio=function(R){R!==void 0&&(st=R,this.setSize(jt,tt,!1))},this.getSize=function(R){return R.set(jt,tt)},this.setSize=function(R,H,K=!0){if(Ot.isPresenting){Tt("WebGLRenderer: Can't change size while VR device is presenting.");return}jt=R,tt=H,e.width=Math.floor(R*st),e.height=Math.floor(H*st),K===!0&&(e.style.width=R+"px",e.style.height=H+"px"),T!==null&&T.setSize(e.width,e.height),this.setViewport(0,0,R,H)},this.getDrawingBufferSize=function(R){return R.set(jt*st,tt*st).floor()},this.setDrawingBufferSize=function(R,H,K){jt=R,tt=H,st=K,e.width=Math.floor(R*K),e.height=Math.floor(H*K),this.setViewport(0,0,R,H)},this.setEffects=function(R){if(v===ln){kt("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(R){for(let H=0;H<R.length;H++)if(R[H].isOutputPass===!0){Tt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}T.setEffects(R||[])},this.getCurrentViewport=function(R){return R.copy(ot)},this.getViewport=function(R){return R.copy(Ct)},this.setViewport=function(R,H,K,q){R.isVector4?Ct.set(R.x,R.y,R.z,R.w):Ct.set(R,H,K,q),M.viewport(ot.copy(Ct).multiplyScalar(st).round())},this.getScissor=function(R){return R.copy($t)},this.setScissor=function(R,H,K,q){R.isVector4?$t.set(R.x,R.y,R.z,R.w):$t.set(R,H,K,q),M.scissor(Ht.copy($t).multiplyScalar(st).round())},this.getScissorTest=function(){return ge},this.setScissorTest=function(R){M.setScissorTest(ge=R)},this.setOpaqueSort=function(R){Mt=R},this.setTransparentSort=function(R){Zt=R},this.getClearColor=function(R){return R.copy(Xt.getClearColor())},this.setClearColor=function(){Xt.setClearColor(...arguments)},this.getClearAlpha=function(){return Xt.getClearAlpha()},this.setClearAlpha=function(){Xt.setClearAlpha(...arguments)},this.clear=function(R=!0,H=!0,K=!0){let q=0;if(R){let Y=!1;if(ut!==null){let Pt=ut.texture.format;Y=g.has(Pt)}if(Y){let Pt=ut.texture.type,Ut=m.has(Pt),Rt=Xt.getClearColor(),Bt=Xt.getClearAlpha(),Vt=Rt.r,re=Rt.g,le=Rt.b;Ut?(E[0]=Vt,E[1]=re,E[2]=le,E[3]=Bt,C.clearBufferuiv(C.COLOR,0,E)):(x[0]=Vt,x[1]=re,x[2]=le,x[3]=Bt,C.clearBufferiv(C.COLOR,0,x))}else q|=C.COLOR_BUFFER_BIT}H&&(q|=C.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),K&&(q|=C.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),q!==0&&C.clear(q)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(R){R.setRenderer(this),U=R},this.dispose=function(){e.removeEventListener("webglcontextlost",he,!1),e.removeEventListener("webglcontextrestored",ie,!1),e.removeEventListener("webglcontextcreationerror",_n,!1),Xt.dispose(),mt.dispose(),xt.dispose(),F.dispose(),Q.dispose(),$.dispose(),St.dispose(),ft.dispose(),dt.dispose(),Ot.dispose(),Ot.removeEventListener("sessionstart",hh),Ot.removeEventListener("sessionend",km),Qr.stop()};function he(R){R.preventDefault(),ba("WebGLRenderer: Context Lost."),D=!0}function ie(){ba("WebGLRenderer: Context Restored."),D=!1;let R=L.autoReset,H=It.enabled,K=It.autoUpdate,q=It.needsUpdate,Y=It.type;Lt(),L.autoReset=R,It.enabled=H,It.autoUpdate=K,It.needsUpdate=q,It.type=Y}function _n(R){kt("WebGLRenderer: A WebGL context could not be created. Reason: ",R.statusMessage)}function Ln(R){let H=R.target;H.removeEventListener("dispose",Ln),qs(H)}function qs(R){xi(R),F.remove(R)}function xi(R){let H=F.get(R).programs;H!==void 0&&(H.forEach(function(K){dt.releaseProgram(K)}),R.isShaderMaterial&&dt.releaseShaderCache(R))}this.renderBufferDirect=function(R,H,K,q,Y,Pt){H===null&&(H=Wt);let Ut=Y.isMesh&&Y.matrixWorld.determinantAffine()<0,Rt=Kx(R,H,K,q,Y);M.setMaterial(q,Ut);let Bt=K.index,Vt=1;if(q.wireframe===!0){if(Bt=W.getWireframeAttribute(K),Bt===void 0)return;Vt=2}let re=K.drawRange,le=K.attributes.position,zt=re.start*Vt,Se=(re.start+re.count)*Vt;Pt!==null&&(zt=Math.max(zt,Pt.start*Vt),Se=Math.min(Se,(Pt.start+Pt.count)*Vt)),Bt!==null?(zt=Math.max(zt,0),Se=Math.min(Se,Bt.count)):le!=null&&(zt=Math.max(zt,0),Se=Math.min(Se,le.count));let je=Se-zt;if(je<0||je===1/0)return;St.setup(Y,q,Rt,K,Bt);let Ne,Pe=vt;if(Bt!==null&&(Ne=rt.get(Bt),Pe=nt,Pe.setIndex(Ne)),Y.isMesh)q.wireframe===!0?(M.setLineWidth(q.wireframeLinewidth*X()),Pe.setMode(C.LINES)):Pe.setMode(C.TRIANGLES);else if(Y.isLine){let Sn=q.linewidth;Sn===void 0&&(Sn=1),M.setLineWidth(Sn*X()),Y.isLineSegments?Pe.setMode(C.LINES):Y.isLineLoop?Pe.setMode(C.LINE_LOOP):Pe.setMode(C.LINE_STRIP)}else Y.isPoints?Pe.setMode(C.POINTS):Y.isSprite&&Pe.setMode(C.TRIANGLES);if(Y.isBatchedMesh)if(et.get("WEBGL_multi_draw"))Pe.renderMultiDraw(Y._multiDrawStarts,Y._multiDrawCounts,Y._multiDrawCount);else{let Sn=Y._multiDrawStarts,Nt=Y._multiDrawCounts,Dn=Y._multiDrawCount,de=Bt?rt.get(Bt).bytesPerElement:1,oi=F.get(q).currentProgram.getUniforms();for(let Hi=0;Hi<Dn;Hi++)oi.setValue(C,"_gl_DrawID",Hi),Pe.render(Sn[Hi]/de,Nt[Hi])}else if(Y.isInstancedMesh)Pe.renderInstances(zt,je,Y.count);else if(K.isInstancedBufferGeometry){let Sn=K._maxInstanceCount!==void 0?K._maxInstanceCount:1/0,Nt=Math.min(K.instanceCount,Sn);Pe.renderInstances(zt,je,Nt)}else Pe.render(zt,je)};function ai(R,H,K,q){U!==null&&R.isNodeMaterial&&U.setObject(q,R),pt===!0&&wt.setState(R,K,!1),R.transparent===!0&&R.side===Ii&&R.forceSinglePass===!1?(R.side=on,R.needsUpdate=!0,fh(R,H,q),R.side=pr,R.needsUpdate=!0,fh(R,H,q),R.side=Ii):fh(R,H,q)}this.compile=function(R,H,K=null){K===null&&(K=R),U!==null&&U.renderStart(R,H,K),S=xt.get(K),S.init(H),b.push(S),K.traverseVisible(function(Y){Y.isLight&&Y.layers.test(H.layers)&&(S.pushLight(Y),Y.castShadow&&S.pushShadow(Y))}),R!==K&&R.traverseVisible(function(Y){Y.isLight&&Y.layers.test(H.layers)&&(S.pushLight(Y),Y.castShadow&&S.pushShadow(Y))}),S.setupLights(),U!==null&&U.updateLights(S.state.lightsArray),_t=this.localClippingEnabled,pt=wt.init(this.clippingPlanes,_t),pt===!0&&wt.setGlobalState(this.clippingPlanes,H),U!==null&&It.render(S.state.shadowsArray,K,H);let q=new Set;return R.traverse(function(Y){if(!(Y.isMesh||Y.isPoints||Y.isLine||Y.isSprite))return;let Pt=Y.material;if(Pt)if(Array.isArray(Pt))for(let Ut=0;Ut<Pt.length;Ut++){let Rt=Pt[Ut];ai(Rt,K,H,Y),q.add(Rt)}else ai(Pt,K,H,Y),q.add(Pt)}),S=b.pop(),U!==null&&U.renderEnd(),q},this.compileAsync=function(R,H,K=null){let q=this.compile(R,H,K);return new Promise(Y=>{function Pt(){if(q.forEach(function(Ut){let Bt=F.get(Ut).currentProgram;(Bt===void 0||Bt.isReady())&&q.delete(Ut)}),q.size===0){Y(R);return}setTimeout(Pt,10)}et.get("KHR_parallel_shader_compile")!==null?Pt():setTimeout(Pt,10)})};let Ys=null;function Hm(R){Ys&&Ys(R)}function hh(){Qr.stop()}function km(){Qr.start()}let Qr=new U_;Qr.setAnimationLoop(Hm),typeof self<"u"&&Qr.setContext(self),this.setAnimationLoop=function(R){Ys=R,Ot.setAnimationLoop(R),R===null?Qr.stop():Qr.start()},Ot.addEventListener("sessionstart",hh),Ot.addEventListener("sessionend",km),this.render=function(R,H){if(H!==void 0&&H.isCamera!==!0){kt("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(D===!0)return;U!==null&&U.renderStart(R,H);let K=Ot.enabled===!0&&Ot.isPresenting===!0,q=T!==null&&(ut===null||K)&&T.begin(P,ut);if(R.matrixWorldAutoUpdate===!0&&R.updateMatrixWorld(),H.parent===null&&H.matrixWorldAutoUpdate===!0&&H.updateMatrixWorld(),Ot.enabled===!0&&Ot.isPresenting===!0&&(T===null||T.isCompositing()===!1)&&(Ot.cameraAutoUpdate===!0&&Ot.updateCamera(H),H=Ot.getCamera()),R.isScene===!0&&R.onBeforeRender(P,R,H,ut),S=xt.get(R,b.length),S.init(H),S.state.textureUnits=z.getTextureUnits(),b.push(S),gt.multiplyMatrices(H.projectionMatrix,H.matrixWorldInverse),lt.setFromProjectionMatrix(gt,Wn,H.reversedDepth),_t=this.localClippingEnabled,pt=wt.init(this.clippingPlanes,_t),y=mt.get(R,w.length),y.init(),w.push(y),Ot.enabled===!0&&Ot.isPresenting===!0){let Ut=P.xr.getDepthSensingMesh();Ut!==null&&Qf(Ut,H,-1/0,P.sortObjects)}Qf(R,H,0,P.sortObjects),y.finish(),U!==null&&U.updateLights(S.state.lightsArray),P.sortObjects===!0&&y.sort(Mt,Zt),G=Ot.enabled===!1||Ot.isPresenting===!1||Ot.hasDepthSensing()===!1,G&&Xt.addToRenderList(y,R),this.info.render.frame++,this.info.autoReset===!0&&this.info.reset(),pt===!0&&wt.beginShadows();let Y=S.state.shadowsArray;if(It.render(Y,R,H),pt===!0&&wt.endShadows(),(q&&T.hasRenderPass())===!1){let Ut=y.opaque,Rt=y.transmissive;if(S.setupLights(),H.isArrayCamera){let Bt=H.cameras;if(Rt.length>0)for(let Vt=0,re=Bt.length;Vt<re;Vt++){let le=Bt[Vt];Vm(Ut,Rt,R,le)}G&&Xt.render(R);for(let Vt=0,re=Bt.length;Vt<re;Vt++){let le=Bt[Vt];Gm(y,R,le,le.viewport)}}else Rt.length>0&&Vm(Ut,Rt,R,H),G&&Xt.render(R),Gm(y,R,H)}ut!==null&&Z===0&&(z.updateMultisampleRenderTarget(ut),z.updateRenderTargetMipmap(ut)),q&&T.end(P),R.isScene===!0&&R.onAfterRender(P,R,H),St.resetDefaultState(),j=-1,at=null,b.pop(),b.length>0?(S=b[b.length-1],z.setTextureUnits(S.state.textureUnits),pt===!0&&wt.setGlobalState(P.clippingPlanes,S.state.camera)):S=null,w.pop(),w.length>0?y=w[w.length-1]:y=null,U!==null&&U.renderEnd()};function Qf(R,H,K,q){if(R.visible===!1)return;if(R.layers.test(H.layers)){if(R.isGroup)K=R.renderOrder;else if(R.isLOD)R.autoUpdate===!0&&R.update(H);else if(R.isLightProbeGrid)S.pushLightProbeGrid(R);else if(R.isLight)S.pushLight(R),R.castShadow&&S.pushShadow(R);else if(R.isSprite){if(!R.frustumCulled||R.intersectsFrustum(lt)){q&&qt.setFromMatrixPosition(R.matrixWorld).applyMatrix4(gt);let Ut=$.update(R),Rt=R.material;Rt.visible&&y.push(R,Ut,Rt,K,qt.z,null,H)}}else if((R.isMesh||R.isLine||R.isPoints)&&(!R.frustumCulled||R.intersectsFrustum(lt))){let Ut=$.update(R),Rt=R.material;if(q&&(R.boundingSphere!==void 0?(R.boundingSphere===null&&R.computeBoundingSphere(),qt.copy(R.boundingSphere.center)):(Ut.boundingSphere===null&&Ut.computeBoundingSphere(),qt.copy(Ut.boundingSphere.center)),qt.applyMatrix4(R.matrixWorld).applyMatrix4(gt)),Array.isArray(Rt)){let Bt=Ut.groups;for(let Vt=0,re=Bt.length;Vt<re;Vt++){let le=Bt[Vt],zt=Rt[le.materialIndex];zt&&zt.visible&&y.push(R,Ut,zt,K,qt.z,le,H)}}else Rt.visible&&y.push(R,Ut,Rt,K,qt.z,null,H)}}let Pt=R.children;for(let Ut=0,Rt=Pt.length;Ut<Rt;Ut++)Qf(Pt[Ut],H,K,q)}function Gm(R,H,K,q){let{opaque:Y,transmissive:Pt,transparent:Ut}=R;S.setupLightsView(K),pt===!0&&wt.setGlobalState(P.clippingPlanes,K),q&&M.viewport(ot.copy(q)),Y.length>0&&uh(Y,H,K),Pt.length>0&&uh(Pt,H,K),Ut.length>0&&uh(Ut,H,K),M.buffers.depth.setTest(!0),M.buffers.depth.setMask(!0),M.buffers.color.setMask(!0),M.setPolygonOffset(!1)}function Vm(R,H,K,q){if((K.isScene===!0?K.overrideMaterial:null)!==null)return;if(S.state.transmissionRenderTarget[q.id]===void 0){let zt=et.has("EXT_color_buffer_half_float")||et.has("EXT_color_buffer_float");S.state.transmissionRenderTarget[q.id]=new Ie(1,1,{generateMipmaps:!0,type:zt?sn:ln,minFilter:mn,samples:Math.max(4,A.samples),stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:se.workingColorSpace})}let Pt=S.state.transmissionRenderTarget[q.id],Ut=q.viewport||ot;Pt.setSize(Ut.z*P.transmissionResolutionScale,Ut.w*P.transmissionResolutionScale);let Rt=P.getRenderTarget(),Bt=P.getActiveCubeFace(),Vt=P.getActiveMipmapLevel();P.setRenderTarget(Pt),P.getClearColor(fe),te=P.getClearAlpha(),te<1&&P.setClearColor(16777215,.5),P.clear(),G&&Xt.render(K);let re=P.toneMapping;P.toneMapping=gi;let le=q.viewport;if(q.viewport!==void 0&&(q.viewport=void 0),S.setupLightsView(q),pt===!0&&wt.setGlobalState(P.clippingPlanes,q),uh(R,K,q),z.updateMultisampleRenderTarget(Pt),z.updateRenderTargetMipmap(Pt),et.has("WEBGL_multisampled_render_to_texture")===!1){let zt=!1;for(let Se=0,je=H.length;Se<je;Se++){let Ne=H[Se],{object:Pe,geometry:Sn,material:Nt,group:Dn}=Ne;if(Nt.side===Ii&&Pe.layers.test(q.layers)){let de=Nt.side;Nt.side=on,Nt.needsUpdate=!0,Wm(Pe,K,q,Sn,Nt,Dn),Nt.side=de,Nt.needsUpdate=!0,zt=!0}}zt===!0&&(z.updateMultisampleRenderTarget(Pt),z.updateRenderTargetMipmap(Pt))}P.setRenderTarget(Rt,Bt,Vt),P.setClearColor(fe,te),le!==void 0&&(q.viewport=le),P.toneMapping=re}function uh(R,H,K){let q=H.isScene===!0?H.overrideMaterial:null;for(let Y=0,Pt=R.length;Y<Pt;Y++){let Ut=R[Y],{object:Rt,geometry:Bt,group:Vt}=Ut,re=Ut.material;re.allowOverride===!0&&q!==null&&(re=q),Rt.layers.test(K.layers)&&Wm(Rt,H,K,Bt,re,Vt)}}function Wm(R,H,K,q,Y,Pt){U!==null&&Y.isNodeMaterial&&U.setObject(R,Y),R.onBeforeRender(P,H,K,q,Y,Pt),R.modelViewMatrix.multiplyMatrices(K.matrixWorldInverse,R.matrixWorld),R.normalMatrix.getNormalMatrix(R.modelViewMatrix),Y.onBeforeRender(P,H,K,q,R,Pt),Y.transparent===!0&&Y.side===Ii&&Y.forceSinglePass===!1?(Y.side=on,Y.needsUpdate=!0,P.renderBufferDirect(K,H,q,Y,R,Pt),Y.side=pr,Y.needsUpdate=!0,P.renderBufferDirect(K,H,q,Y,R,Pt),Y.side=Ii):P.renderBufferDirect(K,H,q,Y,R,Pt),R.onAfterRender(P,H,K,q,Y,Pt)}function fh(R,H,K){H.isScene!==!0&&(H=Wt);let q=F.get(R),Y=S.state.lights,Pt=S.state.shadowsArray,Ut=Y.state.version,Rt=dt.getParameters(R,Y.state,Pt,H,K,S.state.lightProbeGridArray),Bt=dt.getProgramCacheKey(Rt),Vt=q.programs;q.environment=R.isMeshStandardMaterial||R.isMeshLambertMaterial||R.isMeshPhongMaterial?H.environment:null,q.fog=H.fog;let re=R.isMeshStandardMaterial||R.isMeshLambertMaterial&&!R.envMap||R.isMeshPhongMaterial&&!R.envMap;q.envMap=Q.get(R.envMap||q.environment,re),q.envMapRotation=q.environment!==null&&R.envMap===null?H.environmentRotation:R.envMapRotation,Vt===void 0&&(R.addEventListener("dispose",Ln),Vt=new Map,q.programs=Vt);let le=Vt.get(Bt);if(le!==void 0){if(q.currentProgram===le&&q.lightsStateVersion===Ut)return qm(R,Rt),le}else Rt.uniforms=dt.getUniforms(R),U!==null&&R.isNodeMaterial&&U.build(R,K,Rt),R.onBeforeCompile(Rt,P),le=dt.acquireProgram(Rt,Bt),Vt.set(Bt,le),q.uniforms=Rt.uniforms;let zt=q.uniforms;return(!R.isShaderMaterial&&!R.isRawShaderMaterial||R.clipping===!0)&&(zt.clippingPlanes=wt.uniform),qm(R,Rt),q.needsLights=Qx(R),q.lightsStateVersion=Ut,q.needsLights&&(zt.ambientLightColor.value=Y.state.ambient,zt.lightProbe.value=Y.state.probe,zt.sunLights.value=Y.state.sun,zt.sunLightShadows.value=Y.state.sunShadow,zt.directionalLights.value=Y.state.directional,zt.directionalLightShadows.value=Y.state.directionalShadow,zt.spotLights.value=Y.state.spot,zt.spotLightShadows.value=Y.state.spotShadow,zt.rectAreaLights.value=Y.state.rectArea,zt.ltc_1.value=Y.state.rectAreaLTC1,zt.ltc_2.value=Y.state.rectAreaLTC2,zt.pointLights.value=Y.state.point,zt.pointLightShadows.value=Y.state.pointShadow,zt.hemisphereLights.value=Y.state.hemi,zt.sunShadowMatrix.value=Y.state.sunShadowMatrix,zt.sunShadowCascade.value=Y.state.sunShadowCascade,zt.directionalShadowMatrix.value=Y.state.directionalShadowMatrix,zt.spotLightMatrix.value=Y.state.spotLightMatrix,zt.spotLightMap.value=Y.state.spotLightMap,zt.pointShadowMatrix.value=Y.state.pointShadowMatrix),q.lightProbeGrid=S.state.lightProbeGridArray.length>0,q.currentProgram=le,q.uniformsList=null,le}function Xm(R){if(R.uniformsList===null){let H=R.currentProgram.getUniforms();R.uniformsList=po.seqWithValue(H.seq,R.uniforms)}return R.uniformsList}function qm(R,H){let K=F.get(R);K.outputColorSpace=H.outputColorSpace,K.batching=H.batching,K.batchingColor=H.batchingColor,K.instancing=H.instancing,K.instancingColor=H.instancingColor,K.instancingMorph=H.instancingMorph,K.skinning=H.skinning,K.morphTargets=H.morphTargets,K.morphNormals=H.morphNormals,K.morphColors=H.morphColors,K.morphTargetsCount=H.morphTargetsCount,K.numClippingPlanes=H.numClippingPlanes,K.numIntersection=H.numClipIntersection,K.vertexAlphas=H.vertexAlphas,K.vertexTangents=H.vertexTangents,K.toneMapping=H.toneMapping}function Jx(R,H){if(R.length===0)return null;if(R.length===1)return R[0].texture!==null?R[0]:null;_.setFromMatrixPosition(H.matrixWorld);for(let K=0,q=R.length;K<q;K++){let Y=R[K];if(Y.texture!==null&&Y.boundingBox.containsPoint(_))return Y}return null}function Kx(R,H,K,q,Y){H.isScene!==!0&&(H=Wt),z.resetTextureUnits();let Pt=H.fog,Ut=q.isMeshStandardMaterial||q.isMeshLambertMaterial||q.isMeshPhongMaterial?H.environment:null,Rt=ut===null?P.outputColorSpace:ut.isXRRenderTarget===!0?ut.texture.colorSpace:se.workingColorSpace,Bt=q.isMeshStandardMaterial||q.isMeshLambertMaterial&&!q.envMap||q.isMeshPhongMaterial&&!q.envMap,Vt=Q.get(q.envMap||Ut,Bt),re=q.vertexColors===!0&&!!K.attributes.color&&K.attributes.color.itemSize===4,le=!!K.attributes.tangent&&(!!q.normalMap||q.anisotropy>0),zt=!!K.morphAttributes.position,Se=!!K.morphAttributes.normal,je=!!K.morphAttributes.color,Ne=gi;q.toneMapped&&(ut===null||ut.isXRRenderTarget===!0)&&(Ne=P.toneMapping);let Pe=K.morphAttributes.position||K.morphAttributes.normal||K.morphAttributes.color,Sn=Pe!==void 0?Pe.length:0,Nt=F.get(q),Dn=S.state.lights;if(pt===!0&&(_t===!0||R!==at)){let Le=R===at&&q.id===j;wt.setState(q,R,Le)}let de=!1;q.version===Nt.__version?(Nt.needsLights&&Nt.lightsStateVersion!==Dn.state.version||Nt.outputColorSpace!==Rt||Y.isBatchedMesh&&Nt.batching===!1||!Y.isBatchedMesh&&Nt.batching===!0||Y.isBatchedMesh&&Nt.batchingColor===!0&&Y._colorsTexture===null||Y.isBatchedMesh&&Nt.batchingColor===!1&&Y._colorsTexture!==null||Y.isInstancedMesh&&Nt.instancing===!1||!Y.isInstancedMesh&&Nt.instancing===!0||Y.isSkinnedMesh&&Nt.skinning===!1||!Y.isSkinnedMesh&&Nt.skinning===!0||Y.isInstancedMesh&&Nt.instancingColor===!0&&Y.instanceColor===null||Y.isInstancedMesh&&Nt.instancingColor===!1&&Y.instanceColor!==null||Y.isInstancedMesh&&Nt.instancingMorph===!0&&Y.morphTexture===null||Y.isInstancedMesh&&Nt.instancingMorph===!1&&Y.morphTexture!==null||Nt.envMap!==Vt||q.fog===!0&&Nt.fog!==Pt||Nt.numClippingPlanes!==void 0&&(Nt.numClippingPlanes!==wt.numPlanes||Nt.numIntersection!==wt.numIntersection)||Nt.vertexAlphas!==re||Nt.vertexTangents!==le||Nt.morphTargets!==zt||Nt.morphNormals!==Se||Nt.morphColors!==je||Nt.toneMapping!==Ne||Nt.morphTargetsCount!==Sn||!!Nt.lightProbeGrid!=S.state.lightProbeGridArray.length>0)&&(de=!0):(de=!0,Nt.__version=q.version);let oi=Nt.currentProgram;de===!0&&(oi=fh(q,H,Y),U&&q.isNodeMaterial&&U.onUpdateProgram(q,oi,Nt));let Hi=!1,br=!1,Zs=!1,Re=oi.getUniforms(),Ye=Nt.uniforms;if(M.useProgram(oi.program)&&(Hi=!0,br=!0,Zs=!0),q.id!==j&&(j=q.id,br=!0),Nt.needsLights){let Le=Jx(S.state.lightProbeGridArray,Y);Nt.lightProbeGrid!==Le&&(Nt.lightProbeGrid=Le,br=!0)}if(Hi||at!==R){M.buffers.depth.getReversed()&&R.reversedDepth!==!0&&(R._reversedDepth=!0,R.updateProjectionMatrix()),Re.setValue(C,"projectionMatrix",R.projectionMatrix),Re.setValue(C,"viewMatrix",R.matrixWorldInverse);let wr=Re.map.cameraPosition;wr!==void 0&&wr.setValue(C,bt.setFromMatrixPosition(R.matrixWorld)),A.logarithmicDepthBuffer&&Re.setValue(C,"logDepthBufFC",2/(Math.log(R.far+1)/Math.LN2)),(q.isMeshPhongMaterial||q.isMeshToonMaterial||q.isMeshLambertMaterial||q.isMeshBasicMaterial||q.isMeshStandardMaterial||q.isShaderMaterial)&&Re.setValue(C,"isOrthographic",R.isOrthographicCamera===!0),at!==R&&(at=R,br=!0,Zs=!0)}if(Nt.needsLights&&(Dn.state.sunShadowMap.length>0&&Re.setValue(C,"sunShadowMap",Dn.state.sunShadowMap,z),Dn.state.directionalShadowMap.length>0&&Re.setValue(C,"directionalShadowMap",Dn.state.directionalShadowMap,z),Dn.state.spotShadowMap.length>0&&Re.setValue(C,"spotShadowMap",Dn.state.spotShadowMap,z),Dn.state.pointShadowMap.length>0&&Re.setValue(C,"pointShadowMap",Dn.state.pointShadowMap,z)),Y.isSkinnedMesh){Re.setOptional(C,Y,"bindMatrix"),Re.setOptional(C,Y,"bindMatrixInverse");let Le=Y.skeleton;Le&&(Le.boneTexture===null&&Le.computeBoneTexture(),Re.setValue(C,"boneTexture",Le.boneTexture,z))}Y.isBatchedMesh&&(Re.setOptional(C,Y,"batchingTexture"),Re.setValue(C,"batchingTexture",Y._matricesTexture,z),Re.setOptional(C,Y,"batchingIdTexture"),Re.setValue(C,"batchingIdTexture",Y._indirectTexture,z),Re.setOptional(C,Y,"batchingColorTexture"),Y._colorsTexture!==null&&Re.setValue(C,"batchingColorTexture",Y._colorsTexture,z));let Er=K.morphAttributes;if((Er.position!==void 0||Er.normal!==void 0||Er.color!==void 0)&&B.update(Y,K,oi),(br||Nt.receiveShadow!==Y.receiveShadow)&&(Nt.receiveShadow=Y.receiveShadow,Re.setValue(C,"receiveShadow",Y.receiveShadow)),(q.isMeshStandardMaterial||q.isMeshLambertMaterial||q.isMeshPhongMaterial)&&q.envMap===null&&H.environment!==null&&(Ye.envMapIntensity.value=H.environmentIntensity),Ye.dfgLUT!==void 0&&(Ye.dfgLUT.value=zE()),br){if(Re.setValue(C,"toneMappingExposure",P.toneMappingExposure),Nt.needsLights&&jx(Ye,Zs),Pt&&q.fog===!0&&Et.refreshFogUniforms(Ye,Pt),Et.refreshMaterialUniforms(Ye,q,st,tt,S.state.transmissionRenderTarget[R.id]),Nt.needsLights&&Nt.lightProbeGrid){let Le=Nt.lightProbeGrid;Ye.probesSH.value=Le.texture,Ye.probesMin.value.copy(Le.boundingBox.min),Ye.probesMax.value.copy(Le.boundingBox.max),Ye.probesResolution.value.copy(Le.resolution)}po.upload(C,Xm(Nt),Ye,z)}if(q.isShaderMaterial&&q.uniformsNeedUpdate===!0&&(po.upload(C,Xm(Nt),Ye,z),q.uniformsNeedUpdate=!1),q.isSpriteMaterial&&Re.setValue(C,"center",Y.center),Re.setValue(C,"modelViewMatrix",Y.modelViewMatrix),Re.setValue(C,"normalMatrix",Y.normalMatrix),Re.setValue(C,"modelMatrix",Y.matrixWorld),q.uniformsGroups!==void 0){let Le=q.uniformsGroups;for(let wr=0,$s=Le.length;wr<$s;wr++){let Zm=Le[wr];ft.update(Zm,oi),ft.bind(Zm,oi)}}return oi}function jx(R,H){R.ambientLightColor.needsUpdate=H,R.lightProbe.needsUpdate=H,R.sunLights.needsUpdate=H,R.sunLightShadows.needsUpdate=H,R.directionalLights.needsUpdate=H,R.directionalLightShadows.needsUpdate=H,R.pointLights.needsUpdate=H,R.pointLightShadows.needsUpdate=H,R.spotLights.needsUpdate=H,R.spotLightShadows.needsUpdate=H,R.rectAreaLights.needsUpdate=H,R.hemisphereLights.needsUpdate=H}function Qx(R){return R.isMeshLambertMaterial||R.isMeshToonMaterial||R.isMeshPhongMaterial||R.isMeshStandardMaterial||R.isShadowMaterial||R.isShaderMaterial&&R.lights===!0}this.getActiveCubeFace=function(){return J},this.getActiveMipmapLevel=function(){return Z},this.getRenderTarget=function(){return ut},this.setRenderTargetTextures=function(R,H,K){let q=F.get(R);q.__autoAllocateDepthBuffer=R.resolveDepthBuffer===!1,q.__autoAllocateDepthBuffer===!1&&(q.__useRenderToTexture=!1),F.get(R.texture).__webglTexture=H,F.get(R.depthTexture).__webglTexture=q.__autoAllocateDepthBuffer?void 0:K,q.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(R,H){let K=F.get(R);K.__webglFramebuffer=H,K.__useDefaultFramebuffer=H===void 0},this.setRenderTarget=function(R,H=0,K=0){ut=R,J=H,Z=K;let q=null,Y=!1,Pt=!1;if(R){let Rt=F.get(R);if(Rt.__useDefaultFramebuffer!==void 0){M.bindFramebuffer(C.FRAMEBUFFER,Rt.__webglFramebuffer),ot.copy(R.viewport),Ht.copy(R.scissor),Ft=R.scissorTest,M.viewport(ot),M.scissor(Ht),M.setScissorTest(Ft),j=-1;return}else if(Rt.__webglFramebuffer===void 0)z.setupRenderTarget(R);else if(Rt.__hasExternalTextures)z.rebindTextures(R,F.get(R.texture).__webglTexture,F.get(R.depthTexture).__webglTexture);else if(R.depthBuffer){let re=R.depthTexture;if(Rt.__boundDepthTexture!==re){if(re!==null&&F.has(re)&&(R.width!==re.image.width||R.height!==re.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");z.setupDepthRenderbuffer(R)}}let Bt=R.texture;(Bt.isData3DTexture||Bt.isDataArrayTexture||Bt.isCompressedArrayTexture)&&(Pt=!0);let Vt=F.get(R).__webglFramebuffer;R.isWebGLCubeRenderTarget?(Array.isArray(Vt[H])?q=Vt[H][K]:q=Vt[H],Y=!0):R.samples>0&&z.useMultisampledRTT(R)===!1?q=F.get(R).__webglMultisampledFramebuffer:Array.isArray(Vt)?q=Vt[K]:q=Vt,ot.copy(R.viewport),Ht.copy(R.scissor),Ft=R.scissorTest}else ot.copy(Ct).multiplyScalar(st).floor(),Ht.copy($t).multiplyScalar(st).floor(),Ft=ge;if(K!==0&&(q=O),M.bindFramebuffer(C.FRAMEBUFFER,q)&&M.drawBuffers(R,q),M.viewport(ot),M.scissor(Ht),M.setScissorTest(Ft),Y){let Rt=F.get(R.texture);C.framebufferTexture2D(C.FRAMEBUFFER,C.COLOR_ATTACHMENT0,C.TEXTURE_CUBE_MAP_POSITIVE_X+H,Rt.__webglTexture,K)}else if(Pt){let Rt=H;for(let Bt=0;Bt<R.textures.length;Bt++){let Vt=F.get(R.textures[Bt]);C.framebufferTextureLayer(C.FRAMEBUFFER,C.COLOR_ATTACHMENT0+Bt,Vt.__webglTexture,K,Rt)}}else if(R!==null&&K!==0){let Rt=F.get(R.texture);C.framebufferTexture2D(C.FRAMEBUFFER,C.COLOR_ATTACHMENT0,C.TEXTURE_2D,Rt.__webglTexture,K)}j=-1};function Ym(R){let H=F.get(R);return(H.__readFormat!==R.format||H.__readType!==R.type)&&(H.__readFormat=R.format,H.__readType=R.type,H.__formatReadable=A.textureFormatReadable(R.format),H.__typeReadable=A.textureTypeReadable(R.type)),H}this.readRenderTargetPixels=function(R,H,K,q,Y,Pt,Ut,Rt=0){if(!(R&&R.isWebGLRenderTarget)){kt("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Bt=F.get(R).__webglFramebuffer;if(R.isWebGLCubeRenderTarget&&Ut!==void 0&&(Bt=Bt[Ut]),Bt){M.bindFramebuffer(C.FRAMEBUFFER,Bt);try{let Vt=R.textures[Rt],re=Vt.format,le=Vt.type;R.textures.length>1&&C.readBuffer(C.COLOR_ATTACHMENT0+Rt);let zt=Ym(Vt);if(zt.__formatReadable===!1){kt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(zt.__typeReadable===!1){kt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}H>=0&&H<=R.width-q&&K>=0&&K<=R.height-Y&&C.readPixels(H,K,q,Y,yt.convert(re),yt.convert(le),Pt)}finally{let Vt=ut!==null?F.get(ut).__webglFramebuffer:null;M.bindFramebuffer(C.FRAMEBUFFER,Vt)}}},this.readRenderTargetPixelsAsync=async function(R,H,K,q,Y,Pt,Ut,Rt=0){if(!(R&&R.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Bt=F.get(R).__webglFramebuffer;if(R.isWebGLCubeRenderTarget&&Ut!==void 0&&(Bt=Bt[Ut]),Bt)if(H>=0&&H<=R.width-q&&K>=0&&K<=R.height-Y){M.bindFramebuffer(C.FRAMEBUFFER,Bt);let Vt=R.textures[Rt],re=Vt.format,le=Vt.type;R.textures.length>1&&C.readBuffer(C.COLOR_ATTACHMENT0+Rt);let zt=Ym(Vt);if(zt.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(zt.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Se=C.createBuffer();C.bindBuffer(C.PIXEL_PACK_BUFFER,Se),C.bufferData(C.PIXEL_PACK_BUFFER,Pt.byteLength,C.STREAM_READ),C.readPixels(H,K,q,Y,yt.convert(re),yt.convert(le),0),C.bindBuffer(C.PIXEL_PACK_BUFFER,null);let je=ut!==null?F.get(ut).__webglFramebuffer:null;M.bindFramebuffer(C.FRAMEBUFFER,je);let Ne=C.fenceSync(C.SYNC_GPU_COMMANDS_COMPLETE,0);return C.flush(),await i_(C,Ne,4),C.bindBuffer(C.PIXEL_PACK_BUFFER,Se),C.getBufferSubData(C.PIXEL_PACK_BUFFER,0,Pt),C.bindBuffer(C.PIXEL_PACK_BUFFER,null),C.deleteBuffer(Se),C.deleteSync(Ne),Pt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(R,H=null,K=0){let q=Math.pow(2,-K),Y=Math.floor(R.image.width*q),Pt=Math.floor(R.image.height*q),Ut=H!==null?H.x:0,Rt=H!==null?H.y:0;z.setTexture2D(R,0),C.copyTexSubImage2D(C.TEXTURE_2D,K,0,0,Ut,Rt,Y,Pt),M.unbindTexture()},this.copyTextureToTexture=function(R,H,K=null,q=null,Y=0,Pt=0){let Ut,Rt,Bt,Vt,re,le,zt,Se,je,Ne=R.isCompressedTexture?R.mipmaps[Pt]:R.image;if(K!==null)Ut=K.max.x-K.min.x,Rt=K.max.y-K.min.y,Bt=K.isBox3?K.max.z-K.min.z:1,Vt=K.min.x,re=K.min.y,le=K.isBox3?K.min.z:0;else{let Ye=Math.pow(2,-Y);Ut=Math.floor(Ne.width*Ye),Rt=Math.floor(Ne.height*Ye),R.isDataArrayTexture?Bt=Ne.depth:R.isData3DTexture?Bt=Math.floor(Ne.depth*Ye):Bt=1,Vt=0,re=0,le=0}q!==null?(zt=q.x,Se=q.y,je=q.z):(zt=0,Se=0,je=0);let Pe=yt.convert(H.format),Sn=yt.convert(H.type),Nt;H.isData3DTexture?(z.setTexture3D(H,0),Nt=C.TEXTURE_3D):H.isDataArrayTexture||H.isCompressedArrayTexture?(z.setTexture2DArray(H,0),Nt=C.TEXTURE_2D_ARRAY):(z.setTexture2D(H,0),Nt=C.TEXTURE_2D),M.activeTexture(C.TEXTURE0),M.pixelStorei(C.UNPACK_FLIP_Y_WEBGL,H.flipY),M.pixelStorei(C.UNPACK_PREMULTIPLY_ALPHA_WEBGL,H.premultiplyAlpha),M.pixelStorei(C.UNPACK_ALIGNMENT,H.unpackAlignment);let Dn=M.getParameter(C.UNPACK_ROW_LENGTH),de=M.getParameter(C.UNPACK_IMAGE_HEIGHT),oi=M.getParameter(C.UNPACK_SKIP_PIXELS),Hi=M.getParameter(C.UNPACK_SKIP_ROWS),br=M.getParameter(C.UNPACK_SKIP_IMAGES);M.pixelStorei(C.UNPACK_ROW_LENGTH,Ne.width),M.pixelStorei(C.UNPACK_IMAGE_HEIGHT,Ne.height),M.pixelStorei(C.UNPACK_SKIP_PIXELS,Vt),M.pixelStorei(C.UNPACK_SKIP_ROWS,re),M.pixelStorei(C.UNPACK_SKIP_IMAGES,le);let Zs=R.isDataArrayTexture||R.isData3DTexture,Re=H.isDataArrayTexture||H.isData3DTexture;if(R.isDepthTexture){let Ye=F.get(R),Er=F.get(H),Le=F.get(Ye.__renderTarget),wr=F.get(Er.__renderTarget);M.bindFramebuffer(C.READ_FRAMEBUFFER,Le.__webglFramebuffer),M.bindFramebuffer(C.DRAW_FRAMEBUFFER,wr.__webglFramebuffer);for(let $s=0;$s<Bt;$s++)Zs&&(C.framebufferTextureLayer(C.READ_FRAMEBUFFER,C.COLOR_ATTACHMENT0,F.get(R).__webglTexture,Y,le+$s),C.framebufferTextureLayer(C.DRAW_FRAMEBUFFER,C.COLOR_ATTACHMENT0,F.get(H).__webglTexture,Pt,je+$s)),C.blitFramebuffer(Vt,re,Ut,Rt,zt,Se,Ut,Rt,C.DEPTH_BUFFER_BIT,C.NEAREST);M.bindFramebuffer(C.READ_FRAMEBUFFER,null),M.bindFramebuffer(C.DRAW_FRAMEBUFFER,null)}else if(Y!==0||R.isRenderTargetTexture||F.has(R)){let Ye=F.get(R),Er=F.get(H);M.bindFramebuffer(C.READ_FRAMEBUFFER,N),M.bindFramebuffer(C.DRAW_FRAMEBUFFER,k);for(let Le=0;Le<Bt;Le++)Zs?C.framebufferTextureLayer(C.READ_FRAMEBUFFER,C.COLOR_ATTACHMENT0,Ye.__webglTexture,Y,le+Le):C.framebufferTexture2D(C.READ_FRAMEBUFFER,C.COLOR_ATTACHMENT0,C.TEXTURE_2D,Ye.__webglTexture,Y),Re?C.framebufferTextureLayer(C.DRAW_FRAMEBUFFER,C.COLOR_ATTACHMENT0,Er.__webglTexture,Pt,je+Le):C.framebufferTexture2D(C.DRAW_FRAMEBUFFER,C.COLOR_ATTACHMENT0,C.TEXTURE_2D,Er.__webglTexture,Pt),Y!==0?C.blitFramebuffer(Vt,re,Ut,Rt,zt,Se,Ut,Rt,C.COLOR_BUFFER_BIT,C.NEAREST):Re?C.copyTexSubImage3D(Nt,Pt,zt,Se,je+Le,Vt,re,Ut,Rt):C.copyTexSubImage2D(Nt,Pt,zt,Se,Vt,re,Ut,Rt);M.bindFramebuffer(C.READ_FRAMEBUFFER,null),M.bindFramebuffer(C.DRAW_FRAMEBUFFER,null)}else Re?R.isDataTexture||R.isData3DTexture?C.texSubImage3D(Nt,Pt,zt,Se,je,Ut,Rt,Bt,Pe,Sn,Ne.data):H.isCompressedArrayTexture?C.compressedTexSubImage3D(Nt,Pt,zt,Se,je,Ut,Rt,Bt,Pe,Ne.data):C.texSubImage3D(Nt,Pt,zt,Se,je,Ut,Rt,Bt,Pe,Sn,Ne):R.isDataTexture?C.texSubImage2D(C.TEXTURE_2D,Pt,zt,Se,Ut,Rt,Pe,Sn,Ne.data):R.isCompressedTexture?C.compressedTexSubImage2D(C.TEXTURE_2D,Pt,zt,Se,Ne.width,Ne.height,Pe,Ne.data):C.texSubImage2D(C.TEXTURE_2D,Pt,zt,Se,Ut,Rt,Pe,Sn,Ne);M.pixelStorei(C.UNPACK_ROW_LENGTH,Dn),M.pixelStorei(C.UNPACK_IMAGE_HEIGHT,de),M.pixelStorei(C.UNPACK_SKIP_PIXELS,oi),M.pixelStorei(C.UNPACK_SKIP_ROWS,Hi),M.pixelStorei(C.UNPACK_SKIP_IMAGES,br),Pt===0&&H.generateMipmaps&&C.generateMipmap(Nt),M.unbindTexture()},this.initRenderTarget=function(R){F.get(R).__webglFramebuffer===void 0&&z.setupRenderTarget(R)},this.initTexture=function(R){R.isCubeTexture?z.setTextureCube(R,0):R.isData3DTexture?z.setTexture3D(R,0):R.isDataArrayTexture||R.isCompressedArrayTexture?z.setTexture2DArray(R,0):z.setTexture2D(R,0),M.unbindTexture()},this.resetState=function(){J=0,Z=0,ut=null,M.reset(),St.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Wn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=se._getDrawingBufferColorSpace(t),e.unpackColorSpace=se._getUnpackColorSpace()}};var go={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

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


		}`};var ri=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},HE=new mi(-1,1,1,-1,0,1),rm=class extends Dt{constructor(){super(),this.setAttribute("position",new ht([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new ht([0,2,0,0,2,0],2))}},kE=new rm,Yr=class{constructor(t){this._mesh=new ne(kE,t)}dispose(){this._mesh.geometry.dispose()}render(t){t.render(this._mesh,HE)}get material(){return this._mesh.material}set material(t){this._mesh.material=t}};var If=class extends ri{constructor(t,e="tDiffuse"){super(),this.textureID=e,this.uniforms=null,this.material=null,t instanceof Te?(this.uniforms=t.uniforms,this.material=t):t&&(this.uniforms=Zi.clone(t.uniforms),this.material=new Te({name:t.name!==void 0?t.name:"unspecified",defines:Object.assign({},t.defines),uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader})),this._fsQuad=new Yr(this.material)}render(t,e,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var Zc=class extends ri{constructor(t,e){super(),this.scene=t,this.camera=e,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(t,e,n){let i=t.getContext(),s=t.state;s.buffers.color.setMask(!1),s.buffers.depth.setMask(!1),s.buffers.color.setLocked(!0),s.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),s.buffers.stencil.setTest(!0),s.buffers.stencil.setOp(i.REPLACE,i.REPLACE,i.REPLACE),s.buffers.stencil.setFunc(i.ALWAYS,a,4294967295),s.buffers.stencil.setClear(o),s.buffers.stencil.setLocked(!0),t.setRenderTarget(n),this.clear&&t.clear(),t.render(this.scene,this.camera),t.setRenderTarget(e),this.clear&&t.clear(),t.render(this.scene,this.camera),s.buffers.color.setLocked(!1),s.buffers.depth.setLocked(!1),s.buffers.color.setMask(!0),s.buffers.depth.setMask(!0),s.buffers.stencil.setLocked(!1),s.buffers.stencil.setFunc(i.EQUAL,1,4294967295),s.buffers.stencil.setOp(i.KEEP,i.KEEP,i.KEEP),s.buffers.stencil.setLocked(!0)}},Lf=class extends ri{constructor(){super(),this.needsSwap=!1}render(t){t.state.buffers.stencil.setLocked(!1),t.state.buffers.stencil.setTest(!1)}};var Df=class{constructor(t,e){if(this.renderer=t,this._pixelRatio=t.getPixelRatio(),e===void 0){let n=t.getSize(new it);this._width=n.width,this._height=n.height,e=new Ie(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:sn}),e.texture.name="EffectComposer.rt1"}else this._width=e.width,this._height=e.height;this.renderTarget1=e,this.renderTarget2=e.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new If(go),this.copyPass.material.blending=ni,this.timer=new Is}swapBuffers(){let t=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=t}addPass(t){this.passes.push(t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(t,e){this.passes.splice(e,0,t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(t){let e=this.passes.indexOf(t);e!==-1&&this.passes.splice(e,1)}isLastEnabledPass(t){for(let e=t+1;e<this.passes.length;e++)if(this.passes[e].enabled)return!1;return!0}render(t){this.timer.update(),t===void 0&&(t=this.timer.getDelta());let e=this.renderer.getRenderTarget(),n=!1;for(let i=0,s=this.passes.length;i<s;i++){let a=this.passes[i];if(a.enabled!==!1){if(a.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(i),a.render(this.renderer,this.writeBuffer,this.readBuffer,t,n),a.needsSwap){if(n){let o=this.renderer.getContext(),l=this.renderer.state.buffers.stencil;l.setFunc(o.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,t),l.setFunc(o.EQUAL,1,4294967295)}this.swapBuffers()}Zc!==void 0&&(a instanceof Zc?n=!0:a instanceof Lf&&(n=!1))}}this.renderer.setRenderTarget(e)}reset(t){if(t===void 0){let e=this.renderer.getSize(new it);this._pixelRatio=this.renderer.getPixelRatio(),this._width=e.width,this._height=e.height,t=this.renderTarget1.clone(),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=t,this.renderTarget2=t.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(t,e){this._width=t,this._height=e;let n=this._width*this._pixelRatio,i=this._height*this._pixelRatio;this.renderTarget1.setSize(n,i),this.renderTarget2.setSize(n,i);for(let s=0;s<this.passes.length;s++)this.passes[s].setSize(n,i)}setPixelRatio(t){this._pixelRatio=t,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var Nf=class extends ri{constructor(t,e,n=null,i=null,s=null){super(),this.scene=t,this.camera=e,this.overrideMaterial=n,this.clearColor=i,this.clearAlpha=s,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new ct}render(t,e,n){let i=t.autoClear;t.autoClear=!1;let s,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(t.getClearColor(this._oldClearColor),t.setClearColor(this.clearColor,t.getClearAlpha())),this.clearAlpha!==null&&(s=t.getClearAlpha(),t.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&t.clearDepth(),t.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),t.render(this.scene,this.camera),this.clearColor!==null&&t.setClearColor(this._oldClearColor),this.clearAlpha!==null&&t.setClearAlpha(s),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),t.autoClear=i}};var W_={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new ct(0)},defaultOpacity:{value:0}},vertexShader:`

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

		}`};var _o=class r extends ri{constructor(t,e=1,n,i){super(),this.strength=e,this.radius=n,this.threshold=i,this.resolution=t!==void 0?new it(t.x,t.y):new it(256,256),this.clearColor=new ct(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let s=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);this.renderTargetBright=new Ie(s,a,{type:sn,depthBuffer:!1}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let h=0;h<this.nMips;h++){let f=new Ie(s,a,{type:sn,depthBuffer:!1});f.texture.name="UnrealBloomPass.h"+h,f.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(f);let u=new Ie(s,a,{type:sn,depthBuffer:!1});u.texture.name="UnrealBloomPass.v"+h,u.texture.generateMipmaps=!1,this.renderTargetsVertical.push(u),s=Math.round(s/2),a=Math.round(a/2)}let o=W_;this.highPassUniforms=Zi.clone(o.uniforms),this.highPassUniforms.luminosityThreshold.value=i,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new Te({uniforms:this.highPassUniforms,vertexShader:o.vertexShader,fragmentShader:o.fragmentShader}),this.separableBlurMaterials=[];let l=[6,10,14,18,22];s=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);for(let h=0;h<this.nMips;h++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(l[h])),this.separableBlurMaterials[h].uniforms.invSize.value=new it(1/s,1/a),s=Math.round(s/2),a=Math.round(a/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=e,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new I(1,1,1),new I(1,1,1),new I(1,1,1),new I(1,1,1),new I(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=Zi.clone(go.uniforms),this.blendMaterial=new Te({uniforms:this.copyUniforms,vertexShader:go.vertexShader,fragmentShader:go.fragmentShader,premultipliedAlpha:!0,blending:Wr,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new ct,this._oldClearAlpha=1,this._basic=new On,this._fsQuad=new Yr(null)}dispose(){for(let t=0;t<this.renderTargetsHorizontal.length;t++)this.renderTargetsHorizontal[t].dispose();for(let t=0;t<this.renderTargetsVertical.length;t++)this.renderTargetsVertical[t].dispose();this.renderTargetBright.dispose();for(let t=0;t<this.separableBlurMaterials.length;t++)this.separableBlurMaterials[t].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(t,e){let n=Math.round(t/2),i=Math.round(e/2);this.renderTargetBright.setSize(n,i);for(let s=0;s<this.nMips;s++)this.renderTargetsHorizontal[s].setSize(n,i),this.renderTargetsVertical[s].setSize(n,i),this.separableBlurMaterials[s].uniforms.invSize.value=new it(1/n,1/i),n=Math.round(n/2),i=Math.round(i/2)}render(t,e,n,i,s){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let a=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),s&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=n.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=n.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let o=this.renderTargetBright;for(let l=0;l<this.nMips;l++)this._fsQuad.material=this.separableBlurMaterials[l],this.separableBlurMaterials[l].uniforms.colorTexture.value=o.texture,this.separableBlurMaterials[l].uniforms.direction.value=r.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[l]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[l].uniforms.colorTexture.value=this.renderTargetsHorizontal[l].texture,this.separableBlurMaterials[l].uniforms.direction.value=r.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[l]),t.clear(),this._fsQuad.render(t),o=this.renderTargetsVertical[l];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,s&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(n),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=a}_getSeparableBlurMaterial(t){let e=[],n=t/3;for(let a=0;a<t;a++)e.push(.39894*Math.exp(-.5*a*a/(n*n))/n);let i=[],s=[];for(let a=1;a<t;a+=2){let o=e[a],l=a+1<t?e[a+1]:0,c=o+l;i.push((a*o+(a+1)*l)/c),s.push(c)}return new Te({defines:{KERNEL_PAIRS:i.length},uniforms:{colorTexture:{value:null},invSize:{value:new it(.5,.5)},direction:{value:new it(.5,.5)},centerWeight:{value:e[0]},gaussianOffsets:{value:i},gaussianWeights:{value:s}},vertexShader:`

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

				}`})}_getCompositeMaterial(t){return new Te({defines:{NUM_MIPS:t},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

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

				}`})}};_o.BlurDirectionX=new it(1,0);_o.BlurDirectionY=new it(0,1);var $c={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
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

		}`};var Ff=class extends ri{constructor(){super(),this.isOutputPass=!0,this.uniforms=Zi.clone($c.uniforms),this.material=new Hr({name:$c.name,uniforms:this.uniforms,vertexShader:$c.vertexShader,fragmentShader:$c.fragmentShader}),this._fsQuad=new Yr(this.material),this._outputColorSpace=null,this._toneMapping=null}render(t,e,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=t.toneMappingExposure,(this._outputColorSpace!==t.outputColorSpace||this._toneMapping!==t.toneMapping)&&(this._outputColorSpace=t.outputColorSpace,this._toneMapping=t.toneMapping,this.material.defines={},se.getTransfer(this._outputColorSpace)===pe&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===$a?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===Ja?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Ka?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===qr?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Qa?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===to?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===ja&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var si=Math.PI*2,an=Math.PI/180,$n=(r,t,e)=>r<t?t:r>e?e:r,Ji=(r,t,e)=>r+(t-r)*e,Rn=(r,t,e)=>{let n=$n((e-r)/(t-r),0,1);return n*n*(3-2*n)};function Jc(r){let t=r>>>0;return function(){t=t+1831565813>>>0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}var zn=class{constructor(t){this.next=Jc(t)}f(){return this.next()}range(t,e){return t+this.next()*(e-t)}int(t,e){return t+Math.floor(this.next()*(e-t+1))}pick(t){return t[Math.floor(this.next()*t.length)]}chance(t){return this.next()<t}shuffle(t){for(let e=t.length-1;e>0;e--){let n=Math.floor(this.next()*(e+1));[t[e],t[n]]=[t[n],t[e]]}return t}weighted(t){let e=0;for(let[,i]of t)e+=i;let n=this.next()*e;for(let[i,s]of t)if((n-=s)<=0)return i;return t[t.length-1][0]}},sm=new Uint8Array(512);{let r=Jc(1337),t=[...Array(256).keys()];for(let e=255;e>0;e--){let n=Math.floor(r()*(e+1));[t[e],t[n]]=[t[n],t[e]]}for(let e=0;e<512;e++)sm[e]=t[e&255]}var Uf=(r,t)=>sm[sm[r&255]+(t&255)]/255;function X_(r,t){let e=Math.floor(r),n=Math.floor(t),i=r-e,s=t-n,a=i*i*(3-2*i),o=s*s*(3-2*s),l=Uf(e,n),c=Uf(e+1,n),h=Uf(e,n+1),f=Uf(e+1,n+1);return l+(c-l)*a+(h-l)*o+(l-c-h+f)*a*o}function Cn(r,t,e=5,n=2.03,i=.5){let s=0,a=1,o=.5,l=0;for(let c=0;c<e;c++)s+=o*X_(r*a+c*17.3,t*a-c*9.1),l+=o,a*=n,o*=i;return s/l}function q_(r,t,e=5){let n=0,i=1,s=.5,a=0,o=1;for(let l=0;l<e;l++){let c=1-Math.abs(X_(r*i+l*31.7,t*i+l*7.7)*2-1);c*=c,n+=c*s*o,o=c,a+=s,i*=2.05,s*=.5}return n/a}function am(r){return r|=0,r=Math.imul(r^r>>>16,2146121005),r=Math.imul(r^r>>>15,2221713035),r^=r>>>16,(r>>>0)/4294967296}function Kc(r){return document.getElementById(r)}var ue=new Yc({antialias:!1,powerPreference:"high-performance",logarithmicDepthBuffer:!0,stencil:!1});ue.outputColorSpace=De;ue.toneMapping=qr;ue.toneMappingExposure=1;ue.shadowMap.enabled=!0;ue.shadowMap.type=Vr;ue.domElement.id="view";document.body.prepend(ue.domElement);var Fi=ue.capabilities.getMaxAnisotropy(),xe=new Ti,Pn=new Ge(55,innerWidth/innerHeight,.5,16e4);Pn.rotation.order="YXZ";var Ce={level:0,auto:!0,lines:[1440,1080,810],samples:[4,2,0],shadow:[2048,2048,1024],cloudRes:[.5,.35,.25],cloudSteps:[48,32,20],detail:[1,.8,.6],ema:16,slow:0,fast:0};function GE(r,t,e){let n=new Ie(r,t,{type:sn,samples:e,depthBuffer:!0});return n.depthTexture=new Ci(r,t,en),n}var Ni={composer:null,bloom:null,target:null,extraPasses:[]};function VE(){let r=ue.getDrawingBufferSize(new it);Ni.target&&Ni.target.dispose(),Ni.target=GE(r.x,r.y,Ce.samples[Ce.level]);let t=new Df(ue,Ni.target);t.setPixelRatio(1),t.renderToScreen=!0,t.addPass(new Nf(xe,Pn));for(let e of Ni.extraPasses)t.addPass(e);Ni.bloom=new _o(new it(r.x,r.y),.16,.5,.75),t.addPass(Ni.bloom),t.addPass(new Ff),Ni.composer=t,t.setSize(r.x,r.y)}var Y_=0,Z_=0,om=-1;function jc(r){let t=innerWidth,e=innerHeight;if(!r&&t===Y_&&e===Z_&&om===Ce.level)return;Y_=t,Z_=e;let n=$n(Ce.lines[Ce.level]/Math.max(1,e),.5,3);if(ue.setPixelRatio(n),ue.setSize(t,e),Pn.aspect=t/e,Pn.updateProjectionMatrix(),om!==Ce.level||!Ni.composer)om=Ce.level,VE();else{let i=ue.getDrawingBufferSize(new it);Ni.composer.setSize(i.x,i.y)}for(let i of WE)i()}var WE=[];addEventListener("resize",()=>jc());function $_(r,t,e){Ce.ema+=(r-Ce.ema)*.05,Ce.auto&&(Ce.ema>45&&Ce.level<2?(Ce.slow+=t,Ce.slow>4&&(Ce.level++,Ce.slow=0,jc(!0),e&&e(Ce.level))):Ce.slow=0)}function J_(){Ni.composer.render()}var lm=new Gt,Qc=class r{constructor(t){t=t||{},this.zNear=t.webGL===!0?-1:0,this.zFar=1,this.vertices={near:[new I,new I,new I,new I],far:[new I,new I,new I,new I]},t.projectionMatrix!==void 0&&this.setFromProjectionMatrix(t.projectionMatrix,t.maxFar||1e4),t.reversedDepth===!0&&(this.zNear=1,this.zFar=0)}setFromProjectionMatrix(t,e){let n=this.zNear,i=this.zFar,s=t.elements[11]===0;return lm.copy(t).invert(),this.vertices.near[0].set(1,1,n),this.vertices.near[1].set(1,-1,n),this.vertices.near[2].set(-1,-1,n),this.vertices.near[3].set(-1,1,n),this.vertices.near.forEach(function(a){a.applyMatrix4(lm)}),this.vertices.far[0].set(1,1,i),this.vertices.far[1].set(1,-1,i),this.vertices.far[2].set(-1,-1,i),this.vertices.far[3].set(-1,1,i),this.vertices.far.forEach(function(a){a.applyMatrix4(lm);let o=Math.abs(a.z);s?a.z*=Math.min(e/o,1):a.multiplyScalar(Math.min(e/o,1))}),this.vertices}split(t,e){for(;t.length>e.length;)e.push(new r);e.length=t.length;let n=this.vertices.near[0].z,i=this.vertices.far[0].z;for(let s=0;s<t.length;s++){let a=e[s];if(s===0)for(let o=0;o<4;o++)a.vertices.near[o].copy(this.vertices.near[o]);else{let o=(t[s-1]*i-n)/(i-n);for(let l=0;l<4;l++)a.vertices.near[l].lerpVectors(this.vertices.near[l],this.vertices.far[l],o)}if(s===t.length-1)for(let o=0;o<4;o++)a.vertices.far[o].copy(this.vertices.far[o]);else{let o=(t[s]*i-n)/(i-n);for(let l=0;l<4;l++)a.vertices.far[l].lerpVectors(this.vertices.near[l],this.vertices.far[l],o)}}}toSpace(t,e){for(let n=0;n<4;n++)e.vertices.near[n].copy(this.vertices.near[n]).applyMatrix4(t),e.vertices.far[n].copy(this.vertices.far[n]).applyMatrix4(t)}};var cm={lights_fragment_begin:`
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
	`+Yt.lights_pars_begin};var K_=new Gt,hm=new Qc({webGL:!0}),xr=new I,XE=new I,th=new $e,um=[],fm=[],dm=new Gt,j_=new Gt,qE=new I(0,1,0),Of=class{constructor(t){this.camera=t.camera,this.parent=t.parent,this.cascades=t.cascades||3,this.maxFar=t.maxFar||1e5,this.mode=t.mode||"practical",this.shadowMapSize=t.shadowMapSize||2048,this.shadowBias=t.shadowBias||1e-6,this.lightDirection=t.lightDirection||new I(1,-1,1).normalize(),this.lightIntensity=t.lightIntensity||3,this.lightNear=t.lightNear||1,this.lightFar=t.lightFar||2e3,this.lightMargin=t.lightMargin||200,this.customSplitsCallback=t.customSplitsCallback,this.fade=!1,this.mainFrustum=new Qc({webGL:!0}),this.frustums=[],this.breaks=[],this.lights=[],this.shaders=new Map,this._createLights(),this.updateFrustums(),this._injectInclude()}_createLights(){for(let t=0;t<this.cascades;t++){let e=new Ps(16777215,this.lightIntensity);e.castShadow=!0,e.shadow.mapSize.width=this.shadowMapSize,e.shadow.mapSize.height=this.shadowMapSize,e.shadow.camera.near=this.lightNear,e.shadow.camera.far=this.lightFar,e.shadow.bias=this.shadowBias,this.parent.add(e),this.parent.add(e.target),this.lights.push(e)}}_initCascades(){let t=this.camera;t.updateProjectionMatrix(),this.mainFrustum.setFromProjectionMatrix(t.projectionMatrix,this.maxFar),this.mainFrustum.split(this.breaks,this.frustums)}_updateShadowBounds(){let t=this.frustums;for(let e=0;e<t.length;e++){let i=this.lights[e].shadow.camera,s=this.frustums[e],a=s.vertices.near,o=s.vertices.far,l=o[0],c;l.distanceTo(o[2])>l.distanceTo(a[2])?c=o[2]:c=a[2];let h=l.distanceTo(c);if(this.fade){let f=this.camera,u=Math.max(f.far,this.maxFar),d=s.vertices.far[0].z/(u-f.near),p=.25*Math.pow(d,2)*(u-f.near);h+=p}i.left=-h/2,i.right=h/2,i.top=h/2,i.bottom=-h/2,i.updateProjectionMatrix()}}_getBreaks(){let t=this.camera,e=Math.min(t.far,this.maxFar);switch(this.breaks.length=0,this.mode){case"uniform":n(this.cascades,t.near,e,this.breaks);break;case"logarithmic":i(this.cascades,t.near,e,this.breaks);break;case"practical":s(this.cascades,t.near,e,.5,this.breaks);break;case"custom":this.customSplitsCallback===void 0&&console.error("CSM: Custom split scheme callback not defined."),this.customSplitsCallback(this.cascades,t.near,e,this.breaks);break}function n(a,o,l,c){for(let h=1;h<a;h++)c.push((o+(l-o)*h/a)/l);c.push(1)}function i(a,o,l,c){for(let h=1;h<a;h++)c.push(o*(l/o)**(h/a)/l);c.push(1)}function s(a,o,l,c,h){um.length=0,fm.length=0,i(a,o,l,fm),n(a,o,l,um);for(let f=1;f<a;f++)h.push(wf.lerp(um[f-1],fm[f-1],c));h.push(1)}}update(){let t=this.camera,e=this.frustums;dm.lookAt(XE,this.lightDirection,qE),j_.copy(dm).invert();for(let n=0;n<e.length;n++){let i=this.lights[n],s=i.shadow.camera,a=(s.right-s.left)/this.shadowMapSize,o=(s.top-s.bottom)/this.shadowMapSize;K_.multiplyMatrices(j_,t.matrixWorld),e[n].toSpace(K_,hm);let l=hm.vertices.near,c=hm.vertices.far;th.makeEmpty();for(let h=0;h<4;h++)th.expandByPoint(l[h]),th.expandByPoint(c[h]);th.getCenter(xr),xr.z=th.max.z+this.lightMargin,xr.x=Math.floor(xr.x/a)*a,xr.y=Math.floor(xr.y/o)*o,xr.applyMatrix4(dm),i.position.copy(xr),i.target.position.copy(xr),i.target.position.x+=this.lightDirection.x,i.target.position.y+=this.lightDirection.y,i.target.position.z+=this.lightDirection.z}}_injectInclude(){Yt.lights_fragment_begin=cm.lights_fragment_begin,Yt.lights_pars_begin=cm.lights_pars_begin}setupMaterial(t){t.defines=t.defines||{},t.defines.USE_CSM=1,t.defines.CSM_CASCADES=this.cascades,this.fade&&(t.defines.CSM_FADE="");let e=[],n=this,i=this.shaders;t.onBeforeCompile=function(s){let a=Math.min(n.camera.far,n.maxFar);n._getExtendedBreaks(e),s.uniforms.CSM_cascades={value:e},s.uniforms.cameraNear={value:n.camera.near},s.uniforms.shadowFar={value:a},i.set(t,s)},i.set(t,null)}_updateUniforms(){let t=Math.min(this.camera.far,this.maxFar);this.shaders.forEach(function(n,i){if(n!==null){let s=n.uniforms;this._getExtendedBreaks(s.CSM_cascades.value),s.cameraNear.value=this.camera.near,s.shadowFar.value=t}!this.fade&&"CSM_FADE"in i.defines?(delete i.defines.CSM_FADE,i.needsUpdate=!0):this.fade&&!("CSM_FADE"in i.defines)&&(i.defines.CSM_FADE="",i.needsUpdate=!0)},this)}_getExtendedBreaks(t){for(;t.length<this.breaks.length;)t.push(new it);t.length=this.breaks.length;for(let e=0;e<this.cascades;e++){let n=this.breaks[e],i=this.breaks[e-1]||0;t[e].x=i,t[e].y=n}}updateFrustums(){this._getBreaks(),this._initCascades(),this._updateShadowBounds(),this._updateUniforms()}remove(){for(let t=0;t<this.lights.length;t++)this.parent.remove(this.lights[t].target),this.parent.remove(this.lights[t])}dispose(){let t=this.shaders;t.forEach(function(e,n){delete n.onBeforeCompile,delete n.defines.USE_CSM,delete n.defines.CSM_CASCADES,delete n.defines.CSM_FADE,e!==null&&(delete e.uniforms.CSM_cascades,delete e.uniforms.cameraNear,delete e.uniforms.shadowFar),n.needsUpdate=!0}),t.clear()}};var un={sunDir:{value:new I(0,1,0)},sunScatter:{value:new ct(1,.9,.7)},time:{value:0},night:{value:0}};Yt.fog_pars_vertex=`
#ifdef USE_FOG
  varying vec3 vFogWorld;
#endif`;Yt.fog_vertex=`
#ifdef USE_FOG
  vFogWorld = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz );
#endif`;Yt.fog_pars_fragment=`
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
#endif`;Yt.fog_fragment=`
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
#endif`;var pm=null,Q_=new Set;function tx(r){pm=r;for(let t of Q_)ex(t)}function ex(r){if(!pm||r.userData.csmDone)return;let t=r.onBeforeCompile;pm.setupMaterial(r);let e=r.onBeforeCompile;r.onBeforeCompile=(n,i)=>{e.call(r,n,i),t.call(r,n,i)},r.userData.csmDone=!0,r.needsUpdate=!0}function Ue(r,t=null,e=""){r.onBeforeCompile=(i,s)=>{i.uniforms.uFogSun=un.sunDir,i.uniforms.uFogSunCol=un.sunScatter,t&&t(i,s)};let n="reg:"+(e||(t?"hook"+ ++YE:"plain"));return r.customProgramCacheKey=()=>n,Q_.add(r),ex(r),r}var YE=0;var Kt={time:15.5,day:1,night:0,dusk:0,sunEl:0,sunDir:new I(0,1,0),moonDir:new I,turbidity:2.6,envStamp:-1},Zr={rayleigh:1.35,mie:.0042,g:.8,scale:.045},ZE=[5804542996261093e-21,13562911419845635e-21,30265902468824876e-21],$E=[18399918514433978e-2,27798023919660528e-2,40790479543861094e-2];function JE(r){return 1e3*Math.max(0,1-Math.exp(-((1.6110731556870734-Math.acos($n(r,-1,1)))/1.5)))}function rx(r){let t=.2*r*1e-17;return{R:ZE.map(e=>e*Zr.rayleigh),M:$E.map(e=>.434*t*e*Zr.mie)}}function nx(r,t,e,n=new ct){let{R:i,M:s}=rx(e),a=JE(t.y),o=Math.acos(Math.max(0,r.y)),l=1/(Math.cos(o)+.15*Math.pow(93.885-o/an,-1.253)),c=8400*l,h=1250*l,f=r.dot(t),u=.05968310365946075*(1+Math.pow(f*.5+.5,2)),d=Zr.g,p=.07957747154594767*(1-d*d)/Math.pow(1-2*d*f+d*d,1.5),v=$n(Math.pow(1-t.y,5),0,1),g=[0,0,0];for(let m=0;m<3;m++){let E=Math.exp(-(i[m]*c+s[m]*h)),x=(i[m]*u+s[m]*p)/(i[m]+s[m]),_=Math.pow(a*x*(1-E),1.5);_*=Ji(1,Math.pow(a*x*E,.5),v),g[m]=((_+.1*E)*.04+[0,3e-4,75e-5][m])*Zr.scale}return n.setRGB(g[0],g[1],g[2],lr)}function KE(r,t){let{R:e,M:n}=rx(t),i=Math.acos($n(r.y,.001,1)),s=1/(Math.cos(i)+.15*Math.pow(Math.max(93.885-i/an,.01),-1.253));return[0,1,2].map(a=>Math.exp(-(e[a]*8400*s+n[a]*1250*s)))}var ih=new Te({name:"Sky",side:on,depthWrite:!1,depthTest:!1,fog:!1,uniforms:{sunDir:{value:Kt.sunDir},moonDir:{value:Kt.moonDir},turbidity:{value:Kt.turbidity},rayleigh:{value:Zr.rayleigh},mieCoefficient:{value:Zr.mie},mieDirectionalG:{value:Zr.g},night:{value:0},time:{value:0},skyScale:{value:Zr.scale}},vertexShader:`
    uniform vec3 sunDir; uniform float rayleigh, turbidity, mieCoefficient;
    varying vec3 vDir; varying vec3 vBetaR, vBetaM; varying float vSunE;
    const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
    const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
    void main() {
      vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position.z = gl_Position.w * 0.99999;
      float zc = clamp(sunDir.y, -1.0, 1.0);
      vSunE = 1000.0 * max(0.0, 1.0 - exp(-((1.6110731556870734 - acos(zc)) / 1.5)));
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
    }`}),xo=new ne(new Wi(14e4,48,24),ih);xo.renderOrder=-1e3;xo.frustumCulled=!1;xo.matrixAutoUpdate=!1;xe.add(xo);var mm=Yt.lights_fragment_begin,vr=new Of({camera:Pn,parent:xe,cascades:3,maxFar:7e3,mode:"custom",customSplitsCallback:(r,t,e,n)=>{n.push(140/e,1100/e,1)},shadowMapSize:Ce.shadow[0],lightDirection:new I(-1,-1,-1).normalize(),lightIntensity:3.2,lightNear:1,lightFar:16e3,lightMargin:1400,shadowBias:-6e-5});{let r=mm.indexOf("#ifdef STANDARD"),t=mm.indexOf("IncidentLight directLight;"),e=Yt.lights_fragment_begin;r>0&&t>r&&!e.includes("material.dfg")&&(Yt.lights_fragment_begin=e.replace("IncidentLight directLight;",mm.slice(r,t)+"IncidentLight directLight;"))}for(let r of vr.lights)r.shadow.normalBias=.6,r.shadow.radius=2;vr.lights[0].shadow.normalBias=.12;tx(vr);var zf=new As(12572415,5069370,.35);xe.add(zf);var jE=new Hs(ue),rh=new Ti,sx=new ne(new Wi(900,32,16),ih);sx.renderOrder=-1;rh.add(sx);{let r=new ne(new Wi(880,32,16,0,Math.PI*2,Math.PI/2+.02,Math.PI/2-.02),new On({color:1843736,side:on}));rh.add(r),Kt.groundBall=r}var Hf=null;var ax=()=>Hf;function QE(){let r=jE.fromScene(rh,0,1,2e3);Hf&&Hf.dispose(),Hf=r,xe.environment=r.texture}var Bf=45*an,eh=17*an,tw=new I,nh=new ct,gm=new ct;function ix(r,t){let e=(r-12)*15*an,n=-Math.cos(eh)*Math.sin(e),i=Math.sin(eh)*Math.cos(Bf)-Math.cos(eh)*Math.cos(e)*Math.sin(Bf),s=Math.sin(eh)*Math.sin(Bf)+Math.cos(eh)*Math.cos(e)*Math.cos(Bf);return t.set(n,s,-i).normalize()}function _m(r){let t=(Kt.time%24+24)%24;ix(t,Kt.sunDir),ix(t+12.4,Kt.moonDir),Kt.moonDir.y=Math.abs(Kt.moonDir.y)*.8+.12,Kt.moonDir.normalize();let e=Math.asin($n(Kt.sunDir.y,-1,1));Kt.sunEl=e,Kt.day=Rn(-4*an,8*an,e),Kt.night=1-Rn(-12*an,-2*an,e),Kt.dusk=(1-Rn(0,20*an,e))*Rn(-8*an,1*an,e),Kt.turbidity=Ji(3.2,2.4,Rn(0,40*an,e)),ih.uniforms.turbidity.value=Kt.turbidity,ih.uniforms.night.value=Kt.night,un.night.value=Kt.night;let n=Kt.night>.5,i=n?Kt.moonDir:Kt.sunDir;if(vr.lightDirection.copy(i).negate(),n)for(let c of vr.lights)c.color.setRGB(.55,.65,1),c.intensity=.085*Rn(.5,1,Kt.night);else{let c=KE(Kt.sunDir,Kt.turbidity),h=Math.max(c[0],c[1],c[2]);nh.setRGB(c[0]/h,c[1]/h,c[2]/h,lr);let f=Rn(-2*an,6*an,e);for(let u of vr.lights)u.color.copy(nh),u.intensity=3.4*f*(.45+.55*h)}let s=tw.set(-Kt.sunDir.x,.02,-Kt.sunDir.z).normalize();nx(s,Kt.sunDir,Kt.turbidity,nh);let a=new I(Kt.sunDir.x,.02,Kt.sunDir.z).normalize();nx(a,Kt.sunDir,Kt.turbidity,gm);let o=new ct(.0016,.0024,.0042);nh.lerp(o,Kt.night),gm.lerp(o,Kt.night),xe.fog||(xe.fog=new xs(16777215,0,1)),xe.fog.color.copy(nh).multiplyScalar(.92),un.sunScatter.value.copy(gm),un.sunDir.value.copy(Kt.sunDir),xe.fog.near=Ji(34e-6,44e-6,Kt.dusk),xe.fog.far=1500,zf.color.setRGB(.55,.68,.95).multiplyScalar(Ji(.05,1,Kt.day)),zf.groundColor.setRGB(.3,.33,.24).multiplyScalar(Ji(.03,1,Kt.day)),zf.intensity=.08+.1*Kt.night,Kt.groundBall.material.color.setRGB(.09,.1,.075).multiplyScalar(Ji(.02,1,Kt.day)),ue.toneMappingExposure=Ji(2.2,4.6,Kt.night);let l=Math.round(t*6);(r||l!==Kt.envStamp)&&(Kt.envStamp=l,QE())}function ox(r){xo.position.copy(Pn.position),xo.updateMatrix(),ih.uniforms.time.value+=r,un.time.value+=r,vr.update()}var qe={cx:6e3,cz:-1500,r:27e3},Gf=62e3,$r={x0:-1600,x1:1600,z:0,w:45,heading:90,elevation:0},Jr=-190,In={x0:-950,x1:520,z0:-560,z1:-290},gn={cx:13600,cz:-3600,r:7500,pitch:150,street:22,walk:6};var xm=r=>gn.r*(.82+.36*Cn(Math.cos(r)*1.7+5,Math.sin(r)*1.7+9,3)),kf=new Float32Array(1441);for(let r=0;r<=1440;r++){let t=r/1440*Math.PI*2-Math.PI;kf[r]=Math.min(xm(t)+1100,gn.r+1750)}var yr=r=>{let t=((r+Math.PI)/(Math.PI*2)%1+1)%1*1440,e=Math.floor(t),n=t-e;return kf[e]+(kf[Math.min(e+1,1440)]-kf[e])*n};function vm(r,t){let e=r-gn.cx,n=t-gn.cz;return{d:Math.hypot(e,n),a:Math.atan2(n,e)}}var ks=[{x:-5600,z:6200,r:1900,level:-1.2},{x:2600,z:-9800,r:750,level:-1.2},{x:-12500,z:-6e3,r:1100,level:-1.2}],Hn={level:.3,pts:[[-9800,-3e4],[-9e3,-21e3],[-7200,-14e3],[-8600,-8e3],[-6800,-2500],[-7400,2600],[-6100,5200],[-3900,11e3],[-5200,17500],[-2600,24e3],[-3600,32e3]],half:55};Hn.path=(()=>{let r=Hn.pts,t=[];for(let e=0;e<r.length-1;e++){let n=r[Math.max(0,e-1)],i=r[e],s=r[e+1],a=r[Math.min(r.length-1,e+2)],o=Math.max(2,Math.ceil(Math.hypot(s[0]-i[0],s[1]-i[1])/40));for(let l=0;l<o;l++){let c=l/o,h=c*c,f=h*c,u=(d,p,v,g)=>.5*(2*p+(-d+v)*c+(2*d-5*p+4*v-g)*h+(-d+3*p-3*v+g)*f);t.push([u(n[0],i[0],s[0],a[0]),u(n[1],i[1],s[1],a[1])])}}return t.push(r[r.length-1]),t})();function ym(r,t,e){let n=1e12,i=0,s=0;for(let a=0;a<r.length-1;a++){let[o,l]=r[a],[c,h]=r[a+1],f=c-o,u=h-l,d=$n(((t-o)*f+(e-l)*u)/(f*f+u*u),0,1),p=Math.hypot(t-o-f*d,e-l-u*d);p<n&&(n=p,i=a,s=d)}return{d:n,seg:i,t:s}}function ew(r,t){let e=Math.max(0,Math.abs(r-0)-2600),n=Math.max(0,Math.abs(t+150)-1300),i=Rn(0,1800,Math.hypot(e,n)),{d:s,a}=vm(r,t);i*=Rn(yr(a)+150,yr(a)+1500,s);for(let o of ks)i*=Rn(o.r+120,o.r+900,Math.hypot(r-o.x,t-o.z));return i*=Rn(Hn.half+60,Hn.half+700,ym(Hn.pts,r,t).d),i}function lx(r,t){let e=r-qe.cx,n=t-qe.cz,i=Math.hypot(e,n),s=Math.atan2(n,e),a=0,o=i<qe.r+2e3?ew(r,t):1;o>0&&(a+=(Cn(r*21e-5+3.1,t*21e-5-7.3,4)-.47)*70*o+(Cn(r*.0011,t*.0011,3)-.5)*8*o);let l=qe.r+(Cn(Math.cos(s)*2.3+11,Math.sin(s)*2.3+4,3)-.5)*9e3,c=Rn(l-1500,l+9e3,i);if(c>0){let h=q_(r*75e-6+13,t*75e-6-5,6),f=Cn(r*3e-5+2,t*3e-5+8,3);a+=c*(220+h*3900*(.45+f)+Cn(r*6e-4,t*6e-4,4)*320)}for(let h of ks){let f=Math.hypot(r-h.x,t-h.z);f<h.r+200&&(a=Math.min(a,Ji(h.level-9,h.level+1.5,Rn(h.r*.55,h.r+180,f))))}return a}var oe={size:56e3,px:4096,x0:qe.cx-28e3,z0:qe.cz-28e3,forests:[],villages:[],classData:null},Me={MEADOW:0,WHEAT:1,GREENCROP:2,SOIL:3,STUBBLE:4,URBAN:5,SAND:6,WATER:7,AIRFIELD:8},vo=r=>r/oe.size*oe.px,Gs=(r,t)=>[vo(r-oe.x0),vo(t-oe.z0)],nw=[["#bda25e",Me.WHEAT,5],["#c9b47a",Me.WHEAT,3],["#c3b184",Me.STUBBLE,3],["#ad9660",Me.WHEAT,2],["#5f7a3a",Me.GREENCROP,4],["#6d8642",Me.GREENCROP,3],["#506a33",Me.GREENCROP,2],["#839049",Me.GREENCROP,2],["#7a624b",Me.SOIL,2],["#665342",Me.SOIL,1.5],["#8a755b",Me.SOIL,1],["#98a062",Me.MEADOW,2],["#6b884b",Me.MEADOW,3],["#7c9454",Me.MEADOW,2]];function Mr(r,t,e=0){if(r>$r.x0-900-e&&r<$r.x1+900+e&&t>In.z0-700-e&&t<650+e)return!0;let{d:n,a:i}=vm(r,t);if(n<yr(i)+120+e)return!0;for(let s of ks)if(Math.hypot(r-s.x,t-s.z)<s.r+60+e)return!0;return ym(Hn.pts,r,t).d<Hn.half+30+e}function sh(r,t,e,n,i=24,s=.35){let a=[],o=r.range(0,100);for(let l=0;l<i;l++){let c=l/i*si,h=1+(Cn(Math.cos(c)*1.3+o,Math.sin(c)*1.3-o,3)-.5)*2*s;a.push([t+Math.cos(c)*n*h,e+Math.sin(c)*n*h])}return a}function Jn(r,t){r.beginPath(),t.forEach(([e,n],i)=>{let[s,a]=Gs(e,n);i?r.lineTo(s,a):r.moveTo(s,a)}),r.closePath()}function cx(r=()=>[]){let t=oe.px,e=new zn(4711),n=document.createElement("canvas");n.width=n.height=t;let i=document.createElement("canvas");i.width=i.height=t;let s=n.getContext("2d"),a=i.getContext("2d"),o=(h,f,u)=>`rgb(${h},${Math.round((f%Math.PI+Math.PI)%Math.PI/Math.PI*255)},${u*28})`;s.fillStyle="#4f6237",s.fillRect(0,0,t,t),a.fillStyle=o(0,0,Me.MEADOW),a.fillRect(0,0,t,t);{let f=document.createElement("canvas");f.width=f.height=256;let u=f.getContext("2d"),d=u.createImageData(256,256);for(let p=0;p<256;p++)for(let v=0;v<256;v++){let g=Cn(v/24+3,p/24+9,4),m=Cn(v/9+30,p/9-4,3),E=(p*256+v)*4;d.data[E]=90+g*70+m*20,d.data[E+1]=100+g*60+m*25,d.data[E+2]=60+g*40,d.data[E+3]=150}u.putImageData(d,0,0),s.globalCompositeOperation="overlay",s.imageSmoothingEnabled=!0,s.drawImage(f,0,0,t,t),s.globalCompositeOperation="source-over"}let l=[];for(let h=-27e3;h<=27e3;h+=3800)for(let f=-27e3;f<=27e3;f+=3800){let u=qe.cx+h+e.range(-1500,1500),d=qe.cz+f+e.range(-1500,1500);Math.hypot(u-qe.cx,d-qe.cz)>28500||Mr(u,d,-1200)||l.push({x:u,z:d,rad:e.range(2300,3600),ang:e.range(0,Math.PI)})}e.shuffle(l);for(let h of l){s.save(),a.save();let f=sh(e,h.x,h.z,h.rad,28,.3);Jn(s,f),s.clip(),Jn(a,f),a.clip();let u=Math.cos(h.ang),d=Math.sin(h.ang),p=[],v=[];for(let x=-h.rad*1.3;x<h.rad*1.3;)p.push(x),x+=e.range(220,620);for(let x=-h.rad*1.3;x<h.rad*1.3;)v.push(x),x+=e.range(140,420);let g={},m=(x,_)=>{let y=x*997+_;return g[y]||(g[y]=[e.range(-25,25),e.range(-25,25)]),g[y]},E=(x,_)=>{let[y,S]=m(x,_),w=p[x]+y,b=v[_]+S;return[h.x+w*u-b*d,h.z+w*d+b*u]};for(let x=0;x<p.length-1;x++)for(let _=0;_<v.length-1;_++){let y=[E(x,_),E(x+1,_),E(x+1,_+1),E(x,_+1)],S=(y[0][0]+y[2][0])/2,w=(y[0][1]+y[2][1])/2;if(Mr(S,w,60))continue;let[b,T]=e.weighted(nw.map(O=>[O,O[2]])),P=p[x+1]-p[x]>v[_+1]-v[_]?h.ang:h.ang+Math.PI/2;Jn(s,y),s.fillStyle=b,s.fill(),s.save(),Jn(s,y),s.clip(),s.globalAlpha=.08,s.strokeStyle=e.chance(.5)?"#fff":"#000",s.lineWidth=2;let[D,U]=Gs(S,w);s.translate(D,U),s.rotate(P);for(let O=-60;O<60;O+=e.range(3,7))s.beginPath(),s.moveTo(-80,O),s.lineTo(80,O),s.stroke();s.restore(),Jn(a,y),a.fillStyle=o(0,P,T),a.fill(),e.chance(.45)&&(s.strokeStyle=e.chance(.6)?"rgba(46,70,30,0.85)":"rgba(150,135,105,0.8)",s.lineWidth=e.range(.8,1.6),Jn(s,y),s.stroke())}s.restore(),a.restore()}for(let h=0;h<230;h++){let f=e.range(0,si),u=Math.sqrt(e.f())*27500,d=qe.cx+Math.cos(f)*u,p=qe.cz+Math.sin(f)*u,v=e.chance(.15)?e.range(700,1900):e.range(90,520);if(Mr(d,p,v*.6))continue;let g=sh(e,d,p,v,22,.45);oe.forests.push({x:d,z:p,rad:v,shape:g}),Jn(s,g),s.fillStyle=e.chance(.5)?"#2f4a24":"#34502a",s.fill(),s.save(),Jn(s,g),s.clip(),s.globalAlpha=.25;for(let m=0;m<v/12;m++){let[E,x]=Gs(d+e.range(-v,v),p+e.range(-v,v));s.fillStyle=e.chance(.5)?"#1f3318":"#48653a",s.beginPath(),s.arc(E,x,e.range(1,3),0,si),s.fill()}s.restore(),Jn(a,g),a.fillStyle=o(255,0,Me.MEADOW),a.fill()}{let[h,f]=Gs($r.x0-700,In.z0-500),[u,d]=Gs($r.x1+700,520),p=v=>{v.beginPath(),v.roundRect(h,f,u-h,d-f,14)};p(s),s.fillStyle="#5c6f3a",s.fill(),p(a),a.fillStyle=o(0,0,Me.AIRFIELD),a.fill(),s.save(),p(s),s.clip();for(let v=0;v<900;v++){let g=e.range(h,u),m=e.range(f,d),E=e.range(1,6);s.fillStyle=e.pick(["rgba(92,112,58,.35)","rgba(128,132,78,.3)","rgba(78,98,50,.35)","rgba(140,138,90,.22)"]),s.beginPath(),s.arc(g,m,E,0,si),s.fill()}s.restore()}{let h=[];for(let f=0;f<180;f++){let u=f/180*si;h.push([gn.cx+Math.cos(u)*(yr(u)+100),gn.cz+Math.sin(u)*(yr(u)+100)])}Jn(s,h),s.fillStyle="#8a8c84",s.fill(),Jn(a,h),a.fillStyle=o(0,0,Me.URBAN),a.fill()}for(let h=0;h<400&&oe.villages.length<16;h++){let f=e.range(0,si),u=e.range(5e3,24500),d=qe.cx+Math.cos(f)*u,p=qe.cz+Math.sin(f)*u;if(Mr(d,p,900)||oe.villages.some(m=>Math.hypot(m.x-d,m.z-p)<4500)||oe.forests.some(m=>Math.hypot(m.x-d,m.z-p)<m.rad+300))continue;let v={x:d,z:p,r:e.range(380,650),ang:e.range(0,Math.PI)};oe.villages.push(v);let g=sh(e,d,p,v.r,20,.3);Jn(s,g),s.fillStyle="#7d8a5c",s.fill(),Jn(a,g),a.fillStyle=o(0,0,Me.MEADOW),a.fill()}let c=(h,f)=>{s.save(),s.lineJoin="round",s.lineCap="round",s.strokeStyle="#9d9072",s.fillStyle="#9d9072",h(s,f),s.fillStyle="#233a45",s.strokeStyle="#233a45",h(s,0),s.restore(),a.save(),a.lineJoin="round",a.lineCap="round",a.strokeStyle=a.fillStyle=o(0,0,Me.SAND),h(a,f),a.strokeStyle=a.fillStyle=o(0,0,Me.WATER),h(a,0),a.restore()};for(let h of ks){let f=sh(new zn(h.x|0),h.x,h.z,h.r,40,.06);h.shape=f,c((u,d)=>{Jn(u,sh(new zn(h.x|0),h.x,h.z,h.r+d,40,.06)),u.fill()},28)}c((h,f)=>{h.lineWidth=vo((Hn.half+f)*2),h.beginPath(),Hn.path.forEach(([u,d],p)=>{let[v,g]=Gs(u,d);p?h.lineTo(v,g):h.moveTo(v,g)}),h.stroke()},18);for(let h of r(oe.villages))s.strokeStyle=h.width>15?"#5b5d60":"#6e6b66",s.lineWidth=Math.max(.7,vo(h.width)),s.lineJoin="round",s.beginPath(),h.pts.forEach(([f,u],d)=>{let[p,v]=Gs(f,u);d?s.lineTo(p,v):s.moveTo(p,v)}),s.stroke();return oe.classData=a.getImageData(0,0,t,t).data,oe.colorCanvas=n,oe.classCanvas=i,oe}function yo(r,t){let e=Math.floor(vo(r-oe.x0)),n=Math.floor(vo(t-oe.z0));if(!oe.classData||e<0||n<0||e>=oe.px||n>=oe.px)return{forest:0,angle:0,surf:Me.MEADOW};let i=(n*oe.px+e)*4,s=oe.classData;return{forest:s[i]/255,angle:s[i+1]/255*Math.PI,surf:Math.round(s[i+2]/28)}}function Mo(r,t,e,{srgb:n=!0,repeat:i=!0,aniso:s=!0,flipY:a=!0}={}){let o=document.createElement("canvas");o.width=r,o.height=t,e(o.getContext("2d"),r,t);let l=new fi(o);return i&&(l.wrapS=l.wrapT=Xn),l.colorSpace=n?De:Je,s&&(l.anisotropy=Fi),l.flipY=a,l.userData.canvas=o,l}function hx(r,t=2){let e=r.width,n=r.height,i=r.getContext("2d").getImageData(0,0,e,n).data,s=document.createElement("canvas");s.width=e,s.height=n;let a=s.getContext("2d"),o=a.createImageData(e,n),l=o.data,c=(h,f)=>i[((f+n)%n*e+(h+e)%e)*4];for(let h=0;h<n;h++)for(let f=0;f<e;f++){let u=(c(f+1,h)-c(f-1,h))/255*t,d=(c(f,h+1)-c(f,h-1))/255*t,p=Math.hypot(u,d,1),v=(h*e+f)*4;l[v]=(-u/p*.5+.5)*255,l[v+1]=(d/p*.5+.5)*255,l[v+2]=(1/p*.5+.5)*255,l[v+3]=255}return a.putImageData(o,0,0),s}function ux(r,{srgb:t=!1,repeat:e=!0}={}){let n=new fi(r);return e&&(n.wrapS=n.wrapT=Xn),n.colorSpace=t?De:Je,n.anisotropy=Fi,n}var iw=`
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
`,Mm=new Ti,fx=new mi(-1,1,1,-1,0,1),Vf=new ne(new ei(2,2));Mm.add(Vf);Vf.frustumCulled=!1;function dx(r,t={}){return new Te({uniforms:{uLayer:{value:0},...t},vertexShader:"varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",fragmentShader:`precision highp float; varying vec2 vUv; uniform float uLayer;
${iw}
${r}
void main(){ gl_FragColor = bake(vUv); }`,depthTest:!1,depthWrite:!1})}function px(r,t){let e=ue.getRenderTarget(),n=ue.autoClear;ue.autoClear=!1,t(),ue.setRenderTarget(e),ue.autoClear=n}function Ki(r,t,{srgb:e=!1,uniforms:n={},type:i=ln,readback:s=!1}={}){let a=new Ie(r,r,{type:i,depthBuffer:!1,generateMipmaps:!0,minFilter:mn,magFilter:ye,wrapS:Xn,wrapT:Xn});a.texture.colorSpace=e?De:Je,a.texture.anisotropy=Fi;let o=dx(t,n);return Vf.material=o,px(a,()=>{if(ue.setRenderTarget(a),ue.render(Mm,fx),s){let l=new Uint8Array(r*r*4);ue.readRenderTargetPixels(a,0,0,r,r,l),a.texture.userData.pixels=l,a.texture.userData.size=r}}),o.dispose(),a.texture}function Sm(r,t,e,{srgb:n=!1,uniforms:i={}}={}){let s=new wa(r,r,t,{depthBuffer:!1,generateMipmaps:!0,minFilter:mn,magFilter:ye}),a=s.texture;a.wrapS=a.wrapT=Xn,a.colorSpace=n?De:Je,a.anisotropy=Fi;let o=dx(e,i);Vf.material=o,a.generateMipmaps=!1,px(s,()=>{for(let l=0;l<t;l++)o.uniforms.uLayer.value=l,ue.setRenderTarget(s,l),ue.render(Mm,fx)}),ue.setRenderTarget(null);{let l=ue.getContext(),c=ue.state;c.bindTexture(l.TEXTURE_2D_ARRAY,ue.properties.get(a).__webglTexture),l.generateMipmap(l.TEXTURE_2D_ARRAY),c.unbindTexture()}return a.generateMipmaps=!0,o.dispose(),a}var Ke={n:1024,x0:qe.cx-Gf,z0:qe.cz-Gf,size:Gf*2,cell:0,h:null};Ke.cell=Ke.size/(Ke.n-1);function _x(){let r=Ke.n,t=new Float32Array(r*r);for(let e=0;e<r;e++){let n=Ke.z0+e*Ke.cell;for(let i=0;i<r;i++)t[e*r+i]=lx(Ke.x0+i*Ke.cell,n)}Ke.h=t}function we(r,t){let e=Ke.n,n=(r-Ke.x0)/Ke.cell,i=(t-Ke.z0)/Ke.cell;if(n<0||i<0||n>=e-1||i>=e-1)return 0;let s=Math.floor(n),a=Math.floor(i),o=n-s,l=i-a,c=Ke.h,h=a*e+s;return(c[h]*(1-o)+c[h+1]*o)*(1-l)+(c[h+e]*(1-o)+c[h+e+1]*o)*l}function xx(r,t,e=new I){let n=Ke.cell*.5;return e.set(we(r-n,t)-we(r+n,t),2*n,we(r,t-n)-we(r,t+n)).normalize()}var mx=`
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
}`,rw=[[.09,.14,.032],[.13,.15,.045],[.36,.27,.1],[.07,.1,.03],[.11,.075,.045],[.055,.045,.025],[.19,.18,.17],[.78,.81,.86],[.31,.27,.2],[.03,.05,.015]],bm=null;function sw(){let r=Sm(1024,10,mx,{srgb:!0,uniforms:{uMode:{value:0}}}),t=Sm(512,10,mx,{uniforms:{uMode:{value:1}}}),e=Ki(512,"vec4 bake(vec2 uv){ return vec4(fbmP(uv*6., 6., 6), fbmP(uv*23.+7., 23., 4), fbmP(uv*3.+2., 3., 3), 1.); }",{readback:!0});ah.px=e.userData.pixels,ah.n=e.userData.size;let n=new fi(oe.colorCanvas);n.colorSpace=De,n.flipY=!1,n.anisotropy=Fi,n.generateMipmaps=!0;let i=new fi(oe.classCanvas);i.colorSpace=Je,i.flipY=!1,i.magFilter=Fe,i.minFilter=Fe,i.generateMipmaps=!1;let s={uLand:{value:n},uClass:{value:i},uDetD:{value:r},uDetN:{value:t},uMacro:{value:e},uLandRect:{value:new ce(oe.x0,oe.z0,oe.size,oe.px)},uMeans:{value:rw.map(o=>new I(...o))}},a=new Ee({color:16777215,roughness:.92,metalness:0});return a.name="ground",a.userData.U=s,Ue(a,o=>{Object.assign(o.uniforms,s),o.vertexShader=o.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vGP; varying vec3 vGN;`).replace("#include <project_vertex>",`#include <project_vertex>
vGP = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = normal;`),o.fragmentShader=o.fragmentShader.replace("#include <common>",`#include <common>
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
}`)},"ground"),a}var ah={px:null,n:512};function aw(r,t,e){let n=ah.n,i=r/2400*n-.5,s=t/2400*n-.5,a=Math.floor(i),o=Math.floor(s),l=i-a,c=s-o;for(let h=0;h<3;h++){let f=(u,d)=>ah.px[((d%n+n)%n*n+(u%n+n)%n)*4+h]/255;e[h]=(f(a,o)*(1-l)+f(a+1,o)*l)*(1-c)+(f(a,o+1)*(1-l)+f(a+1,o+1)*l)*c}return e}var So=(r,t,e)=>{let n=Math.min(1,Math.max(0,(e-r)/(t-r)));return n*n*(3-2*n)},ow=[0,0,0],gx=new I;function vx(r,t){if(!ah.px)return 0;let e=we(r,t);if(e<250)return 0;let n=[(r-oe.x0)/oe.size,(t-oe.z0)/oe.size],i=n[0]<0||n[0]>1||n[1]<0||n[1]>1?0:So(0,.035,Math.min(n[0],1-n[0],n[1],1-n[1]));if(Math.max(1-i,So(140,420,e))<.5)return 0;xx(r,t,gx);let s=1-gx.y,a=aw(r,t,ow);return So(.45,.6,a[0]+a[1]*.3)*(1-So(1300,1650,e+(a[2]-.5)*300))*So(90,220,e)*(1-So(.5,.7,s))}var Em=24,Ui=Ke.size/Em,lw=[128,64,32,16,8],cw=[3200,8500,18e3,34e3,1/0],yx=[];function Mx(r,t,e){let n=lw[e],i=n+1,s=Ui/n,a=Ke.x0+(r+.5)*Ui,o=Ke.z0+(t+.5)*Ui,l=4*i,c=i*i+l,h=new Float32Array(c*3),f=new Float32Array(c*3),u=[],d=new I,p=(x,_,y,S)=>{let w=we(_,y);xx(_,y,d),h[x*3]=_-a,h[x*3+1]=w-S,h[x*3+2]=y-o,f[x*3]=d.x,f[x*3+1]=d.y,f[x*3+2]=d.z};for(let x=0;x<i;x++)for(let _=0;_<i;_++)p(x*i+_,a-Ui/2+_*s,o-Ui/2+x*s,0);for(let x=0;x<n;x++)for(let _=0;_<n;_++){let y=x*i+_,S=y+1,w=y+i,b=w+1;u.push(y,w,S,S,w,b)}let v=s*.6+20,g=i*i,m=[[0,0,1,0],[i-1,0,0,1],[i-1,i-1,-1,0],[0,i-1,0,-1]];for(let[x,_,y,S]of m){let w=g;for(let b=0;b<i;b++){let T=x+y*b,P=_+S*b;p(g++,a-Ui/2+T*s,o-Ui/2+P*s,v)}for(let b=0;b<i-1;b++){let T=x+y*b,P=_+S*b,D=P*i+T,U=(_+S*(b+1))*i+(x+y*(b+1)),O=w+b,N=w+b+1;u.push(D,U,O,U,N,O)}}let E=new Dt;return E.setAttribute("position",new ae(h,3)),E.setAttribute("normal",new ae(f,3)),E.setIndex(u),E.computeBoundingSphere(),E.computeBoundingBox(),E}function Sx(){bm=sw();for(let r=0;r<Em;r++)for(let t=0;t<Em;t++){let e={tx:t,tz:r,cx:Ke.x0+(t+.5)*Ui,cz:Ke.z0+(r+.5)*Ui,geos:[],mesh:null,lod:-1};e.mesh=new ne(Mx(t,r,4),bm),e.geos[4]=e.mesh.geometry,e.lod=4,e.mesh.position.set(e.cx,0,e.cz),e.mesh.receiveShadow=!0,e.mesh.castShadow=!1,e.mesh.matrixAutoUpdate=!1,e.mesh.updateMatrix(),e.mesh.name="terrain",xe.add(e.mesh),yx.push(e)}return bm}function wm(r,t=2){let e=0;for(let n of yx){let i=Math.max(0,Math.abs(r.x-n.cx)-Ui/2),s=Math.max(0,Math.abs(r.z-n.cz)-Ui/2),a=Math.hypot(i,s,Math.max(0,r.y-2e3)*.5),o=cw.findIndex(l=>a<l);if(!n.geos[o])if(e<t||t<0)n.geos[o]=Mx(n.tx,n.tz,o),e++;else{let l=o+1;for(;l<5&&!n.geos[l];)l++;o=l}o!==n.lod&&(n.mesh.geometry=n.geos[o],n.lod=o);for(let l=0;l<3;l++)n.geos[l]&&l<o-1&&(n.geos[l].dispose(),n.geos[l]=null)}return e}var Vs=[];function hw(r,t=30){let e=new bs(r.map(([i,s])=>new I(i,0,s)),!1,"centripetal"),n=Math.max(4,Math.round(e.getLength()/t));return e.getSpacedPoints(n).map(i=>[i.x,i.z])}function Kr(r,t,e,n=0,i=!0){let s={pts:i?hw(r):r,width:t,kind:e,traffic:n};return Vs.push(s),s}function bx(r){let t=gn.cx,e=gn.cz,n=gn.r+250;Kr([[-27e3,-1200],[-17e3,-2200],[-9e3,-2700],[-3200,-2650],[-150,-2600],[4200,-3e3],[t-n,e]],24,"hw",70),Kr([[-4200,-29e3],[-3600,-16e3],[-3200,-2650],[-2700,7e3],[-800,16e3],[-1500,28e3]],24,"hw",60),Kr([[-150,-960],[-150,-1500],[-120,-2100],[-150,-2600]],16,"road",14);let i=[];for(let o=0;o<=72;o++){let l=o/72*si;i.push([t+Math.cos(l)*n,e+Math.sin(l)*n])}Kr(i,24,"hw",110);for(let o of[-1.1,.35,1.25,2.15,-2.2]){let l=[];for(let c=0;c<=5;c++){let h=n+c*3600;l.push([t+Math.cos(o)*h+Math.sin(c*1.7)*350,e+Math.sin(o)*h+Math.cos(c*1.3)*350])}Kr(l,24,"hw",55)}for(let o of r){o.len=o.r*1.7,o.side=o.r*.9;let l=Math.cos(o.ang),c=Math.sin(o.ang);Kr([[o.x-l*o.len/2,o.z-c*o.len/2],[o.x+l*o.len/2,o.z+c*o.len/2]],7,"road",2),Kr([[o.x+c*o.side,o.z-l*o.side],[o.x-c*o.side,o.z+l*o.side]],6,"road",1)}let s=new zn(99),a=Vs.filter(o=>o.kind==="hw");for(let o of r){let l=null,c=1e12;for(let u of a)for(let d=0;d<u.pts.length;d+=4){let[p,v]=u.pts[d],g=Math.hypot(p-o.x,v-o.z);g<c&&(c=g,l=[p,v])}if(!l)continue;let h=[[o.x,o.z]],f=Math.max(2,Math.round(c/1800));for(let u=1;u<f;u++){let d=u/f;h.push([o.x+(l[0]-o.x)*d+s.range(-300,300),o.z+(l[1]-o.z)*d+s.range(-300,300)])}h.push(l),Kr(h,7,"road",3),o.road=h}return Vs}function uw(r){return Mo(256,1024,(t,e,n)=>{t.fillStyle="#34373b",t.fillRect(0,0,e,n);for(let s=0;s<9e3;s++){let a=Math.random()*60|0;t.fillStyle=`rgba(${a},${a},${a},0.12)`,t.fillRect(Math.random()*e,Math.random()*n,2,2)}let i=(s,a,o)=>{if(t.fillStyle="rgba(232,232,224,0.9)",!o)t.fillRect(s-a/2,0,a,n);else for(let l=0;l<n;l+=o[0]+o[1])t.fillRect(s-a/2,l,a,o[0])};if(r==="hw"){let s=e/24;t.fillStyle="#8c8c86",t.fillRect(e/2-1.5*s,0,3*s,n);for(let a of[-1,1])i(e/2+a*1.9*s,3,null),i(e/2+a*10.8*s,3,null),i(e/2+a*6.35*s,3,[3/30*n,9/30*n]);t.fillStyle="rgba(0,0,0,0.18)";for(let a of[-1,1])for(let o of[4.1,8.6])t.fillRect(e/2+a*o*s-6,0,12,n)}else i(e*.06,3,null),i(e*.94,3,null),i(e/2,3,[3/30*n,6/30*n])},{srgb:!0})}function fw(r,t,e=.3,n=30){let i=r.pts,s=[],a=[],o=[],l=[],c=0;for(let u=0;u<i.length;u++){let d=i[Math.max(0,u-1)],p=i[Math.min(i.length-1,u+1)],v=p[0]-d[0],g=p[1]-d[1],m=Math.hypot(v,g)||1,E=g/m,x=-v/m;u>0&&(c+=Math.hypot(i[u][0]-i[u-1][0],i[u][1]-i[u-1][1]));for(let _ of[1,-1]){let y=i[u][0]+E*r.width/2*_,S=i[u][1]+x*r.width/2*_;s.push(y,Math.max(we(y,S),we(i[u][0],i[u][1]))+e,S),l.push(0,1,0),a.push(_>0?0:1,c/n)}if(u>0){let _=u*2;o.push(_-2,_-1,_,_-1,_+1,_)}}let h=new Dt;h.setAttribute("position",new ht(s,3)),h.setAttribute("normal",new ht(l,3)),h.setAttribute("uv",new ht(a,2)),h.setIndex(o);let f=new ne(h,t);return f.receiveShadow=!0,f.name="road-"+r.kind,xe.add(f),r.length=c,f}function Ex(){let r={};for(let t of["hw","road"]){let e=uw(t);e.anisotropy=Fi,r[t]=Ue(new Ee({map:e,roughness:.88,metalness:0}),null,"road")}for(let t of Vs)t.kind!=="street"&&fw(t,r[t.kind==="hw"?"hw":"road"],t.kind==="hw"?.35:.3)}var Wf=10;function wx(r=[]){let e=Vs.filter(S=>S.traffic>0).concat(r).map(S=>{let w=[],b=0,T=0,P=S.pts,D=[];for(let O=0;O<P.length-1;O++)D.push(Math.hypot(P[O+1][0]-P[O][0],P[O+1][1]-P[O][1]));let U=D.reduce((O,N)=>O+N,0);for(let O=0;O<=U;O+=Wf){for(;T<D.length-1&&b+D[T]<O;)b+=D[T],T++;let N=D[T]?(O-b)/D[T]:0,k=P[T][0]+(P[T+1][0]-P[T][0])*N,J=P[T][1]+(P[T+1][1]-P[T][1])*N;w.push([k,S.y!==void 0?S.y:we(k,J)+(S.kind==="hw"?.35:.3),J])}return{r:S,pts:w,len:(w.length-1)*Wf}}),n=Math.max(...e.map(S=>S.pts.length)),i=e.length,s=new Float32Array(n*i*4);e.forEach((S,w)=>S.pts.forEach((b,T)=>{let P=(w*n+T)*4;s[P]=b[0],s[P+1]=b[1],s[P+2]=b[2],s[P+3]=1}));let a=new xn(s,n,i,nn,en);a.needsUpdate=!0;let o=[[new Xe(1.8,.7,4.4).translate(0,.6,0),[1,1,1],0],[new Xe(1.62,.5,2.3).translate(0,1.18,.25),[.12,.14,.16],0],[new Xe(1.5,.16,.05).translate(0,.75,-2.22),[1,1,.9],1],[new Xe(1.5,.14,.05).translate(0,.78,2.22),[.8,.05,.04],2]],l=[],c=[],h=[],f=[];for(let[S,w,b]of o){let T=S.toNonIndexed();for(let P=0;P<T.attributes.position.count;P++)l.push(T.attributes.position.getX(P),T.attributes.position.getY(P),T.attributes.position.getZ(P)),c.push(T.attributes.normal.getX(P),T.attributes.normal.getY(P),T.attributes.normal.getZ(P)),h.push(...w),f.push(b)}let u=new Dt;u.setAttribute("position",new ht(l,3)),u.setAttribute("normal",new ht(c,3)),u.setAttribute("color",new ht(h,3)),u.setAttribute("aLamp",new ht(f,1));let d=[],p=new zn(2024),v=[15264492,12172737,1842979,9051416,2375283,12890746,15921908,5002588,3099962].map(S=>new ct(S));e.forEach((S,w)=>{let b=S.r,T=Math.round(S.len/1e3*b.traffic);for(let P=0;P<T;P++){let D=p.chance(.5)?1:-1,U=b.kind==="hw"?[3.9,7.8]:b.kind==="street"?[3.2]:[1.9];d.push({row:w,s0:p.range(0,S.len),v:(b.kind==="hw"?p.range(24,36):b.kind==="street"?p.range(8,14):p.range(14,22))*D,lane:p.pick(U),len:S.len,col:p.pick(v)})}});let g=Ue(new Ee({vertexColors:!0,roughness:.35,metalness:.5}),S=>{Object.assign(S.uniforms,{uPaths:{value:a},uTime:un.time,uNight:un.night}),S.vertexShader=S.vertexShader.replace("#include <common>",`#include <common>
uniform sampler2D uPaths; uniform float uTime; attribute vec4 aCar; attribute float aLen; attribute float aLamp; varying float vLamp;
vec3 pathAt(float row, float s){ float f = s / ${Wf.toFixed(1)}; int i = int(floor(f)); vec3 a = texelFetch(uPaths, ivec2(i, int(row)), 0).xyz, b = texelFetch(uPaths, ivec2(i + 1, int(row)), 0).xyz; return mix(a, b, fract(f)); }`).replace("#include <beginnormal_vertex>",`
float cs = mod(aCar.y + uTime * aCar.z, aLen - ${Wf.toFixed(1)});
vec3 cp = pathAt(aCar.x, cs), cq = pathAt(aCar.x, cs + 4.);
vec3 cf = normalize(cq - cp) * sign(aCar.z); vec3 cr = normalize(vec3(-cf.z, 0., cf.x)), cu = vec3(0., 1., 0.);
vec3 objectNormal = cr * normal.x + cu * normal.y - cf * normal.z;`).replace("#include <begin_vertex>","vec3 transformed = cp + cr * (position.x + aCar.w) + cu * position.y - cf * position.z; vLamp = aLamp;"),S.fragmentShader=S.fragmentShader.replace("#include <common>",`#include <common>
uniform float uNight; varying float vLamp;`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
totalEmissiveRadiance += (vLamp > .5 && vLamp < 1.5 ? vec3(1., .95, .8) * 3. : vLamp > 1.5 ? vec3(1., .08, .05) * 1.6 : vec3(0.)) * (0.05 + uNight);`)},"traffic"),m=new Ai(u,g,d.length),E=new Float32Array(d.length*4),x=new Float32Array(d.length),_=new Gt,y=new ct;return d.forEach((S,w)=>{E.set([S.row+.5,S.s0,S.v,S.lane*Math.sign(S.v)*Math.sign(S.v)],w*4),x[w]=S.len,m.setMatrixAt(w,_),m.setColorAt(w,S.col)}),u.setAttribute("aCar",new Yn(E,4)),u.setAttribute("aLen",new Yn(x,1)),m.frustumCulled=!1,m.castShadow=!1,m.receiveShadow=!0,m.name="traffic",xe.add(m),{mesh:m,count:d.length}}var dw=[],Tx={value:800};function Xf(r,{pos:t,col:e,size:n,papi:i,seq:s},{day:a=.18,maxPx:o=48,minPx:l=2}={}){let c=t.length/3,h=new Dt;h.setAttribute("position",new ht(t,3)),h.setAttribute("color",new ht(e,3)),h.setAttribute("aSize",new ht(n,1)),h.setAttribute("aPapi",new ht(i||new Float32Array(c),1)),h.setAttribute("aSeq",new ht(s||new Float32Array(c).fill(-1),1));let f=new Te({uniforms:{uNight:un.night,uTime:un.time,uScale:Tx,uDay:{value:a}},vertexShader:`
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
        float px = aSize * uScale / d;
        gl_PointSize = clamp(px * 3., ${l.toFixed(1)}, ${o.toFixed(1)});
        vCol = c * on * clamp(px * 1.5, .1, 1.) * exp(-d * 1.4e-5);
        #include <logdepthbuf_vertex>
      }`,fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec3 vCol;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = gl_PointCoord * 2. - 1.; float r2 = dot(p, p); if (r2 > 1.) discard;
        gl_FragColor = vec4(vCol * (exp(-r2 * 7.) + .15 * exp(-r2 * 2.)), 1.);
      }`,transparent:!0,depthWrite:!1,blending:Wr}),u=new ys(h,f);return u.frustumCulled=!1,u.name=r,u.renderOrder=10,u.matrixAutoUpdate=!1,xe.add(u),dw.push(u),u}function Ax(r,t){let e=t.getDrawingBufferSize(pw).y;Tx.value=e/(2*Math.tan(r.fov*Math.PI/360))}var pw=new it;var ve={},jr=[],kn=512,Mn=1024;function Ae(r,t,e){t.name=r,t.i=jr.length,t.tileH=t.tileH||t.storey*4,t.storey=t.storey||t.tileH,t.draw=e,jr.push(t),ve[r]=t}{let r=(x="#5f7a94",_="#1e2b37")=>[x,_],t=(x,_,y)=>{x.fill(_,0,.72),x.noise(9e3,.07,2);for(let S=0;S<x.tileH;S+=.075)x.rm(0,S,x.tileW,S+.013,y,0,.64)},e=(x,_)=>{x.fill(_,0,.7),x.noise(2500,.03,3);for(let y=0;y<x.tileH;y+=.18)x.rm(0,y,x.tileW,y+.03,"rgba(0,0,0,.13)",0,.6),x.rm(0,y+.03,x.tileW,y+.06,"rgba(255,255,255,.14)",0,.76)},n=(x,_)=>{x.fill(_,0,.7);for(let y=0;y<x.tileW;y+=.25)x.rm(y,0,y+.08,x.tileH,"rgba(0,0,0,.12)",0,.55),x.rm(y+.08,0,y+.13,x.tileH,"rgba(255,255,255,.13)",0,.82);x.noise(2500,.04,3)},i=["#1f2d4a","#2b4a34","#6e1f24","#1b1b1d","#3c5a6b","#5a3a5e","#7a5a2a"],s=(x,_,y,S,w,b,T,P=!0)=>{x.rm(_,y,_+S,y+w,b,0,.6),x.rm(_+.07,y+.07,_+S-.07,y+w-.07,T,1,.36),P&&(x.rm(_+S/2-.03,y+.07,_+S/2+.03,y+w-.07,b,0,.6),x.rm(_+.07,y+w*.52,_+S-.07,y+w*.52+.06,b,0,.6))},a=(x,_,y,S,w,b=1.5)=>T=>{T.fill(x,0,.8);let P=Math.round(12/b);for(let D=0;D<4;D++){let U=D*4;for(let O=0;O<P;O++){let N=O*b+.05,k=(O+1)*b-.05;T.rm(N,U+.05,k,U+1.05,[S,w],0,.6),T.rm(N,U+1.12,k,U+3.95,[_,y],1,.5)}}T.noise(900,.035,2)};Ae("cw_blue",{tileW:12,storey:4,lit:[8,4],rough:.3,metal:.45,litFrac:.34,warm:.25,wall:"#8e979f"},a("#8d969e","#6e8fae","#23374d","#3b4d5e","#2a3947")),Ae("cw_dark",{tileW:12,storey:4,lit:[8,4],rough:.28,metal:.4,litFrac:.3,warm:.3,wall:"#34373b"},a("#2f3236","#5a5c5c","#15171a","#2c2d2f","#1c1d20")),Ae("cw_green",{tileW:12,storey:4,lit:[8,4],rough:.3,metal:.45,litFrac:.34,warm:.25,wall:"#a7b0b3"},a("#aab3b6","#86a8ab","#2b4a52","#5a7577","#3c5658")),Ae("cw_bronze",{tileW:12,storey:4,lit:[4,4],rough:.3,metal:.5,litFrac:.32,warm:.4,wall:"#5a4a3a"},a("#4d3f31","#8a7a62","#2e261d","#3d3228","#261f18",3)),Ae("office_ribbon",{tileW:12,storey:3.9,lit:[8,4],rough:.8,metal:0,litFrac:.3,warm:.3,wall:"#c9c5bc"},x=>{x.fill("#cbc7be",0,.72),x.noise(5e3,.06,3);for(let _=0;_<4;_++){let y=_*3.9;x.rm(0,y+1,12,y+3.05,"#3a4046",0,.45);for(let S=0;S<8;S++)x.rm(S*1.5+.06,y+1.06,(S+1)*1.5-.06,y+3,r("#627e98","#1f2d3b"),1,.38);x.rm(0,y+3.05,12,y+3.13,"#e2ded6",0,.9)}}),Ae("office_stone",{tileW:12,storey:3.9,lit:[4,4],rough:.78,metal:0,litFrac:.3,warm:.45,wall:"#d4ccb8"},x=>{x.fill("#d6cfbd",0,.74),x.noise(6e3,.05,3);for(let _=0;_<15.6;_+=.6)x.rm(0,_,12,_+.025,"rgba(0,0,0,.10)",0,.66);for(let _=0;_<4;_++)for(let y=0;y<4;y++){let S=_*3.9,w=y*3+.65;x.rm(w-.08,S+.82,w+1.78,S+3.28,"#8f8878",0,.55),x.rm(w,S+.9,w+1.7,S+3.2,r("#5d7893","#1c2a38"),1,.4),x.rm(w+.83,S+.9,w+.87,S+3.2,"#2b2e31",0,.5),x.rm(w-.15,S+.78,w+1.85,S+.86,"#e6e0d2",0,.9)}}),Ae("office_grid",{tileW:12,storey:3.9,lit:[6,4],rough:.82,metal:0,litFrac:.28,warm:.35,wall:"#bdbab1"},x=>{x.fill("#bebab0",0,.8),x.noise(5e3,.06,3);for(let _=0;_<4;_++)for(let y=0;y<6;y++){let S=_*3.9,w=y*2;x.rm(w+.28,S+1,w+1.72,S+3.35,"#6f6c66",0,.5),x.rm(w+.34,S+1.04,w+1.66,S+3.3,r("#56708a","#18242f"),1,.3)}}),Ae("res_brick",{tileW:13.6,storey:3.1,lit:[4,4],rough:.88,metal:0,litFrac:.42,warm:.8,wall:"#8a4c3a"},x=>{t(x,"#8c4b39","rgba(225,215,200,.35)");for(let _=0;_<4;_++)for(let y=0;y<4;y++){let S=_*3.1,w=y*3.4+1.05;x.rm(w-.12,S+2.62,w+1.42,S+2.8,"#d9d2c3",0,.88),x.rm(w-.1,S+.78,w+1.4,S+.86,"#d9d2c3",0,.9),s(x,w,S+.86,1.3,1.74,"#f0ede6",r())}}),Ae("res_render",{tileW:13.6,storey:3.1,lit:[4,4],rough:.86,metal:0,litFrac:.45,warm:.85,wall:"#e4ddcf"},x=>{x.fill("#e6dfd1",0,.74),x.noise(7e3,.04,4);for(let _=0;_<4;_++){let y=_*3.1;x.rm(0,y+3,13.6,y+3.1,"#d2cabb",0,.85);for(let S=0;S<4;S++){let w=S*3.4+1.1,b=["#3f5a52","#4a5663","#6b4a3a","#556b4a"][x.r()*4|0];x.rm(w-.62,y+.9,w-.02,y+2.45,b,0,.8),x.rm(w+1.22,y+.9,w+1.82,y+2.45,b,0,.8),s(x,w,y+.9,1.2,1.55,"#ece8e0",r()),x.rm(w-.1,y+.84,w+1.3,y+.9,"#cfc7b8",0,.9)}}}),Ae("res_modern",{tileW:13.6,storey:3.1,lit:[4,4],rough:.7,metal:0,litFrac:.48,warm:.75,wall:"#dcdcd8"},x=>{x.fill("#dededa",0,.76),x.noise(4e3,.035,3);for(let _=0;_<4;_++){let y=_*3.1;for(let S=0;S<4;S++){let w=S*3.4+.35;x.rm(w,y+.12,w+2.7,y+2.75,"#3b3f44",0,.5),x.rm(w+.05,y+.17,w+2.65,y+2.7,r("#6b8599","#223140"),1,.36),x.rm(w+1.32,y+.17,w+1.38,y+2.7,"#3b3f44",0,.5),S%2===0&&(x.rm(w-.2,y,w+6.3,y+.22,"#f2f2ef",0,.95),x.rm(w-.2,y+.22,w+6.3,y+1.15,"rgba(170,195,205,.55)",0,.9))}}}),Ae("res_yellow",{tileW:13.6,storey:3.1,lit:[4,4],rough:.88,metal:0,litFrac:.42,warm:.85,wall:"#b89a68"},x=>{t(x,"#b99a66","rgba(235,228,210,.35)");for(let _=0;_<4;_++)for(let y=0;y<4;y++){let S=_*3.1,w=y*3.4+1.12;x.rm(w-.1,S+2.72,w+1.26,S+2.84,"#e9e2d0",0,.88),s(x,w,S+.8,1.16,1.9,"#f3f0ea",r()),x.rm(w-.08,S+.72,w+1.24,S+.8,"#2a2a2a",0,.9)}});let o=x=>_=>{x(_);for(let y of[0,6.4])_.rm(y,0,y+.07,12,"#3a3a3a",0,.8);for(let y=0;y<4;y++)for(let S=0;S<4;S++){let w=y*3,b=S*3.2+1.05;_.rm(b-.1,w+.78,b+1.2,w+.85,"#dcd5c6",0,.9),s(_,b,w+.85,1.1,1.65,"#f1eee7",r()),_.rm(b-.1,w+2.5,b+1.2,w+2.64,"#dcd5c6",0,.88)}},l=x=>t(x,"#8e4d3a","rgba(225,215,200,.32)"),c=x=>{x.fill("#e9e3d6",0,.74),x.noise(6e3,.04,4)};Ae("row_brick",{tileW:12.8,storey:3,lit:[4,4],rough:.88,metal:0,litFrac:.45,warm:.85,wall:"#8d4f3b"},o(l)),Ae("row_paint",{tileW:12.8,storey:3,lit:[4,4],rough:.86,metal:0,litFrac:.45,warm:.85,wall:"#e6e0d3"},o(c)),Ae("house_siding",{tileW:12,storey:2.8,lit:[4,4],rough:.8,metal:0,litFrac:.4,warm:.9,wall:"#e6e2da"},x=>{e(x,"#e8e4dc");for(let _=0;_<4;_++)for(let y=0;y<4;y++){if(y===2)continue;let S=_*2.8,w=y*3+.95;x.rm(w-.1,S+.82,w+1.2,S+2.3,"#f7f6f2",0,.8),s(x,w,S+.92,1.1,1.28,"#f7f6f2",r("#617b92","#1f2b36"))}}),Ae("gf_shop",{tileW:12,tileH:4.5,lit:[2,1],rough:.6,metal:.1,litFrac:.85,warm:.8,wall:"#bdb6a8"},x=>{x.fill("#bab3a5",0,.8),x.noise(3e3,.05,3);for(let _=0;_<2;_++){let y=_*6,S=["#1d3a5a","#7b1e22","#23513a","#e9e4d8","#2d2d30","#a4611c"][x.r()*6|0];x.rm(y+.25,3.55,y+5.75,4.3,S,0,.86),x.rm(y+1.2,3.8,y+4.8,4.05,"rgba(255,255,255,.55)",0,.86),x.rm(y+.25,.45,y+5.75,3.45,"#2b2f33",0,.5),x.rm(y+.33,.5,y+4.1,3.38,r("#8aa2b2","#26343f"),1,.4),x.rm(y+4.25,.03,y+5.65,3.38,r("#4c5a66","#161c22"),1,.36),x.rm(y+.25,0,y+4.15,.45,"#3a3836",0,.7)}}),Ae("gf_lobby",{tileW:12,tileH:6,lit:[4,1],rough:.5,metal:.2,litFrac:.9,warm:.6,wall:"#3c3f43"},x=>{x.fill("#3a3d41",0,.8);for(let _=0;_<8;_++)x.rm(_*1.5+.06,.1,(_+1)*1.5-.06,5.2,r("#8eaab8","#243440"),1,.4);x.rm(0,5.2,12,6,"#2c2f33",0,.85);for(let _ of[0,6])x.rm(_,0,_+.45,6,"#5b5750",0,.9);x.rm(4.6,0,7.4,2.6,"#1b2229",1,.3)}),Ae("gf_res",{tileW:13.6,tileH:3.6,lit:[4,1],rough:.85,metal:0,litFrac:.4,warm:.85,wall:"#c9c2b4"},x=>{x.fill("#c8c1b3",0,.76),x.noise(4e3,.05,3);for(let _=.45;_<3.6;_+=.45)x.rm(0,_,13.6,_+.04,"rgba(0,0,0,.18)",0,.6);for(let _=0;_<4;_++){let y=_*3.4+1;_===1?(x.rm(y-.1,0,y+1.6,2.75,"#4a3a2e",0,.45),x.rm(y+.05,.05,y+1.45,2.2,"#5b3f2c",0,.5),x.rm(y+.15,2.22,y+1.35,2.62,r("#8aa2b2","#2a3842"),1,.4)):s(x,y,1,1.3,1.7,"#efebe3",r())}});let h=x=>_=>{x(_);for(let y=0;y<2;y++){let S=y*6.4,w=i[_.r()*i.length|0];_.rm(S+.55,.3,S+1.65,2.75,"#efeae0",0,.62),_.rm(S+.65,.35,S+1.55,2.25,w,0,.5),_.rm(S+.65,2.3,S+1.55,2.65,r("#8ca3b3","#2b3943"),1,.4),_.rm(S+.4,0,S+1.8,.3,"#d7d1c4",0,.9),_.rm(S+2.9,.75,S+5.2,2.55,"#f1eee7",0,.62),_.rm(S+2.98,.83,S+5.12,2.47,r(),1,.38),_.rm(S+3.68,.83,S+3.74,2.47,"#f1eee7",0,.62),_.rm(S+4.38,.83,S+4.44,2.47,"#f1eee7",0,.62),_.rm(S,0,S+.07,3,"#3a3a3a",0,.8)}};Ae("gf_row_brick",{tileW:12.8,tileH:3,lit:[2,1],rough:.88,metal:0,litFrac:.55,warm:.9,wall:"#8d4f3b"},h(l)),Ae("gf_row_paint",{tileW:12.8,tileH:3,lit:[2,1],rough:.86,metal:0,litFrac:.55,warm:.9,wall:"#e6e0d3"},h(c)),Ae("gf_house",{tileW:12,tileH:3.1,lit:[4,1],rough:.8,metal:0,litFrac:.5,warm:.9,wall:"#e6e2da"},x=>{e(x,"#e8e4dc"),x.rm(0,0,12,.32,"#9c968c",0,.85);for(let _=0;_<4;_++){let y=_*3;if(_===1){let S=i[x.r()*i.length|0];x.rm(y+.95,.32,y+2.05,2.55,"#f7f6f2",0,.8),x.rm(y+1.05,.32,y+1.95,2.45,S,0,.55),x.rm(y+1.2,1.85,y+1.8,2.3,r("#8aa2b2","#2a3842"),1,.4),x.rm(y+.6,2.6,y+2.4,2.8,"#f7f6f2",0,.92)}else x.rm(y+.85,.95,y+2.15,2.45,"#f7f6f2",0,.8),s(x,y+.95,1.05,1.1,1.3,"#f7f6f2",r("#617b92","#1f2b36"))}}),Ae("gf_house_side",{tileW:12,tileH:3.1,lit:[4,1],rough:.8,metal:0,litFrac:.45,warm:.9,wall:"#e6e2da"},x=>{e(x,"#e8e4dc"),x.rm(0,0,12,.32,"#9c968c",0,.85);for(let _ of[0,2]){let y=_*3;x.rm(y+.85,.95,y+2.15,2.45,"#f7f6f2",0,.8),s(x,y+.95,1.05,1.1,1.3,"#f7f6f2",r("#617b92","#1f2b36"))}}),Ae("gf_garage",{tileW:12,tileH:3,lit:[1,1],rough:.8,metal:0,litFrac:0,warm:.9,wall:"#e6e2da"},x=>{e(x,"#e8e4dc"),x.rm(0,0,12,.3,"#9c968c",0,.85),x.rm(2.6,0,9.4,2.45,"#f7f6f2",0,.8),x.rm(2.8,0,9.2,2.3,"#e4e2dc",0,.5);for(let _=.45;_<2.3;_+=.46)x.rm(2.8,_,9.2,_+.05,"rgba(0,0,0,.2)",0,.42)}),Ae("gf_dock",{tileW:12,tileH:5,lit:[2,1],rough:.5,metal:.45,litFrac:.3,warm:.3,wall:"#a9b1b8"},x=>{n(x,"#aeb6bd");for(let _=0;_<2;_++){let y=_*6+1.2;x.rm(y-.2,1,y+3.2,4.6,"#555a60",0,.5),x.rm(y,1.2,y+3,4.4,"#8a9096",0,.45);for(let S=1.3;S<4.4;S+=.25)x.rm(y,S,y+3,S+.04,"rgba(0,0,0,.25)",0,.4);x.rm(y+.2,.9,y+.5,1.3,"#111",0,.9),x.rm(y+2.5,.9,y+2.8,1.3,"#111",0,.9),x.rm(y+3.6,0,y+4.5,2.1,"#6d747a",0,.5),x.rm(y+3.2,4.6,y+3.5,4.8,"#fff4c8",1,.8)}}),Ae("ind_metal",{tileW:12,storey:6,lit:[4,4],rough:.45,metal:.55,litFrac:.2,warm:.4,wall:"#aab2b9"},x=>{n(x,"#aeb6bd");for(let _=0;_<4;_++){let y=_*6;x.rm(0,y+5.9,12,y+6,"rgba(0,0,0,.2)",0,.6);for(let S of[1,3])x.rm(S*3+.2,y+4.5,S*3+2.8,y+5.3,r("#8fa5b5","#34444f"),1,.45)}}),Ae("terminal",{tileW:12,storey:4.5,lit:[8,4],rough:.3,metal:.5,litFrac:.7,warm:.5,wall:"#c5ccd2"},a("#c9d0d6","#9ab7c9","#35505f","#6c8594","#4d6574",1.5)),Ae("gf_hangar",{tileW:24,tileH:20,lit:[12,1],rough:.5,metal:.5,litFrac:.6,warm:.3,wall:"#9aa3aa"},x=>{x.fill("#8e979e",0,.55);for(let _=0;_<24;_+=4)x.rm(_,0,_+.1,17.4,"rgba(0,0,0,.4)",0,.4),x.rm(_+.1,0,_+.2,17.4,"rgba(255,255,255,.14)",0,.8);for(let _=.9;_<17.4;_+=.9)x.rm(0,_,24,_+.05,"rgba(0,0,0,.12)",0,.55);x.rm(0,17.4,24,20,"#5d646a",0,.6),x.rm(0,17.4,24,17.6,"#c9a227",0,.8);for(let _=.5;_<24;_+=2)x.rm(_,18.1,_+1.5,19.4,r("#9fb3c2","#3a4a55"),1,.4);x.noise(3e3,.04,3)}),Ae("roof_gravel",{tileW:24,tileH:24,lit:[1,1],rough:.95,metal:0,litFrac:0,warm:0,wall:"#6b6b69"},x=>{x.fill("#72726f",0,.6),x.noise(26e3,.09,2);for(let _=0;_<6;_++){let y=x.r()*22,S=x.r()*22;x.rm(y,S,y+.45,S+.45,"#2c2c2c",0,.3)}x.rm(0,11.97,24,12.05,"rgba(0,0,0,.18)",0,.55),x.rm(11.97,0,12.05,24,"rgba(0,0,0,.18)",0,.55)}),Ae("roof_light",{tileW:24,tileH:24,lit:[1,1],rough:.85,metal:0,litFrac:0,warm:0,wall:"#c9ccca"},x=>{x.fill("#b4b7b5",0,.6),x.noise(12e3,.05,3);for(let _=0;_<24;_+=2)x.rm(0,_,24,_+.05,"rgba(0,0,0,.09)",0,.75)}),Ae("roof_dark",{tileW:24,tileH:24,lit:[1,1],rough:.9,metal:0,litFrac:0,warm:0,wall:"#3f4042"},x=>{x.fill("#434446",0,.6),x.noise(2e4,.08,3);for(let _=0;_<24;_+=1)x.rm(0,_,24,_+.04,"rgba(255,255,255,.05)",0,.72)});let f=x=>{let _=Math.round($n(x,0,1)*255);return`rgb(${_},${_},${_})`},u=x=>{let _=[0,1,2].map(y=>{let S=document.createElement("canvas");return S.width=y===2?kn/2:kn,S.height=y===2?Mn/2:Mn,S});return _.forEach((y,S)=>{let w=y.getContext("2d");S===2&&w.scale(.5,.5);let b=Jc(1e3+x.i*77),T=kn/x.tileW,P=Mn/x.tileH,D=(O,N,k,J,Z)=>{if(S===1)return f(J);if(S===2)return f(Z);if(Array.isArray(O)){let ut=w.createLinearGradient(0,Mn-k*P,0,Mn-N*P);return ut.addColorStop(0,O[0]),ut.addColorStop(1,O[1]),ut}return O},U={r:b,tileW:x.tileW,tileH:x.tileH,rm(O,N,k,J,Z,ut=0,j=.7){w.fillStyle=D(Z,N,J,ut,j),w.fillRect(O*T,Mn-J*P,(k-O)*T,(J-N)*P)},fill(O,N=0,k=.7){w.fillStyle=D(O,0,x.tileH,N,k),w.fillRect(0,0,kn,Mn)},noise(O,N,k=3){for(let J=0;J<O;J++){let Z=b()*kn,ut=b()*Mn,j=1+b()*k,at=1+b()*k,ot=b()*90|0;S!==1&&(w.fillStyle=`rgba(${ot},${ot},${ot},${N})`,w.fillRect(Z,ut,j,at))}}};x.draw(U)}),_},d=jr.length,p=new Uint8Array(kn*Mn*4*d),v=new Uint8Array(kn/2*Mn/2*4*d),g=kn/2,m=Mn/2;for(let x of jr){let[_,y,S]=u(x),w=_.getContext("2d").getImageData(0,0,kn,Mn).data,b=y.getContext("2d").getImageData(0,0,kn,Mn).data,T=x.i*kn*Mn*4;for(let N=0;N<Mn;N++){let k=(Mn-1-N)*kn*4,J=T+N*kn*4;for(let Z=0;Z<kn*4;Z+=4)p[J+Z]=w[k+Z],p[J+Z+1]=w[k+Z+1],p[J+Z+2]=w[k+Z+2],p[J+Z+3]=b[k+Z]}let P=S.getContext("2d").getImageData(0,0,g,m).data,D=x.i*g*m*4,U=2.4,O=(N,k)=>P[((k+m)%m*g+(N+g)%g)*4];for(let N=0;N<m;N++)for(let k=0;k<g;k++){let J=(O(k+1,N)-O(k-1,N))/255*U,Z=(O(k,N+1)-O(k,N-1))/255*U,ut=Math.hypot(J,Z,1),j=D+((m-1-N)*g+k)*4;v[j]=(-J/ut*.5+.5)*255,v[j+1]=(Z/ut*.5+.5)*255,v[j+2]=(1/ut*.5+.5)*255,v[j+3]=255}}let E=(x,_,y,S)=>{let w=new cr(x,_,y,d);return w.format=nn,w.type=ln,w.colorSpace=S?De:Je,w.wrapS=w.wrapT=Xn,w.minFilter=mn,w.magFilter=ye,w.generateMipmaps=!0,w.anisotropy=Fi,w.needsUpdate=!0,w};ve._diff=E(p,kn,Mn,!0),ve._nrm=E(v,g,m,!1)}var bo={uFacD:{value:ve._diff},uFacN:{value:ve._nrm},uNight:{value:0},uTile:{value:jr.map(r=>new ce(r.tileW,r.tileH,r.lit[0],r.lit[1]))},uMat:{value:jr.map(r=>new ce(r.rough,r.metal,r.litFrac,r.warm))},uWall:{value:jr.map(r=>{let t=new ct(r.wall);return new I(t.r,t.g,t.b)})}};function Ix(r){let t=new Ee({roughness:.8,metalness:0,envMapIntensity:.8});t.name="building-"+r;let e=jr.length;return Ue(t,n=>{Object.assign(n.uniforms,bo),n.vertexShader=n.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aFac; attribute vec4 aFac2; attribute vec2 aFac3;
varying vec3 vFP; varying vec4 vFA; varying vec3 vFB; varying vec2 vF3; varying float vFace; varying vec3 vFT; varying vec3 vFBi;`).replace("#include <begin_vertex>",`#include <begin_vertex>
{ vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 lp = position * sc; float top = step(.5, normal.y);
  vec3 tObj = top > .5 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), normal));
  vec3 bObj = top > .5 ? vec3(0., 0., -1.) : vec3(0., 1., 0.);
  ${r==="box"?`float onX = step(.5, abs(normal.x));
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
  fEmis = lamp * fGlass * on * uNight * mix(.6 + .6 * fHash(vec3(cell.yx, seed + 5.)), .55, far) * .42; }`).replace("#include <color_fragment>","").replace("#include <roughnessmap_fragment>","float roughnessFactor = fRough;").replace("#include <metalnessmap_fragment>","float metalnessFactor = fMetal;").replace("#include <normal_fragment_maps>","{ vec3 mapN = fNrm; mapN.xy *= 1.15; normal = normalize(normalize(vFT) * mapN.x + normalize(vFBi) * mapN.y + normal * mapN.z); }").replace("#include <emissivemap_fragment>","totalEmissiveRadiance = fEmis;")},"building-"+r),t}function mw(){let r=[],t=[],e=(s,a,o,l)=>{r.push(...s,...a,...o,...s,...o,...l),t.push(0,0,0,0,0,0)},n=(s,a,o)=>{r.push(...s,...a,...o),t.push(1,1,1)};e([-.5,0,.5],[.5,0,.5],[.5,1,0],[-.5,1,0]),e([.5,0,-.5],[-.5,0,-.5],[-.5,1,0],[.5,1,0]),n([.5,0,.5],[.5,0,-.5],[.5,1,0]),n([-.5,0,-.5],[-.5,0,.5],[-.5,1,0]);let i=new Dt;return i.setAttribute("position",new ht(r,3)),i.setAttribute("uv",new ht(new Array(r.length/3*2).fill(0),2)),i.setAttribute("aKind",new ht(t,1)),i.computeVertexNormals(),i}function gw(){let t=[],e=(h,f,u)=>t.push(...h,...f,...u),n=[-.5,0,.5],i=[.5,0,.5],s=[.5,0,-.5],a=[-.5,0,-.5],o=[-.5+.5,1,0],l=[.5-.5,1,0];e(n,i,l),e(n,l,o),e(s,a,o),e(s,o,l),e(i,s,l),e(a,n,o);let c=new Dt;return c.setAttribute("position",new ht(t,3)),c.setAttribute("uv",new ht(new Array(t.length/3*2).fill(0),2)),c.setAttribute("aKind",new ht(new Array(t.length/3).fill(0),1)),c.computeVertexNormals(),c}var _w=Mo(512,512,(r,t,e)=>{let n=Jc(4242);r.fillStyle="#d6d2cc",r.fillRect(0,0,t,e);let i=e/20,s=t/13.33;for(let a=0;a<20;a++){let o=a%2*s/2;for(let l=-s;l<t+s;l+=s){let c=200+n()*50|0;r.fillStyle=`rgb(${c},${c-4},${c-8})`,r.fillRect(l+o+1,a*i+1,s-2,i-2)}r.fillStyle="rgba(0,0,0,.35)",r.fillRect(0,a*i+i-3,t,3)}}),xw=(()=>{let r=document.createElement("canvas");r.width=r.height=256;let t=r.getContext("2d"),e=t.createImageData(256,256);for(let n=0;n<256;n++)for(let i=0;i<256;i++){let s=n/256*20%1,a=(i/256*13.33+Math.floor(n/256*20)%2*.5)%1,o=s*.8+(a<.04||a>.96?-.25:0)+.1,l=(n*256+i)*4;e.data[l]=e.data[l+1]=e.data[l+2]=$n(o,0,1)*255,e.data[l+3]=255}return t.putImageData(e,0,0),ux(hx(r,2.2))})();function vw(){let r=new Ee({map:_w,normalMap:xw,roughness:.74,metalness:0,envMapIntensity:.5});return r.name="pitched-roof",Ue(r,t=>{t.vertexShader=t.vertexShader.replace("#include <common>",`#include <common>
attribute float aKind; attribute vec4 aRf; attribute vec3 aWall;
varying float vKind; varying vec3 vWallC; varying vec2 vRuv;`).replace("#include <begin_vertex>",`#include <begin_vertex>
{ vec3 rsc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  if (aKind > .5) { transformed.x = sign(position.x) * (.5 - aRf.x / rsc.x); transformed.z = position.z * (1. - 2. * aRf.x / rsc.z); }
  vec3 rlp = transformed * rsc; vKind = aKind; vWallC = aWall;
  vRuv = aKind < .5 ? vec2(rlp.x, (.5 - abs(position.z)) * 2. * sqrt(rsc.z * rsc.z * .25 + rsc.y * rsc.y)) : vec2(rlp.z, rlp.y);
  vMapUv = vRuv / 4.; vNormalMapUv = vMapUv; }`),t.fragmentShader=t.fragmentShader.replace("#include <common>",`#include <common>
varying float vKind; varying vec3 vWallC; varying vec2 vRuv;`).replace("#include <color_fragment>","if (vKind > .5) { diffuseColor.rgb = vWallC * (fract(vRuv.y / .18) < .16 ? .86 : 1.); } else diffuseColor.rgb *= vColor.rgb;").replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
if (vKind > .5) normal = nonPerturbedNormal;`)},"pitched-roof"),r}function Tm(r,t,e,n,i){let s=new Ee({map:r,normalMap:t||null,roughness:n,metalness:0,envMapIntensity:.5});return Ue(s,a=>{a.vertexShader=a.vertexShader.replace("#include <uv_vertex>",`#include <uv_vertex>
vMapUv = (instanceMatrix * vec4(position, 1.)).xz / ${e.toFixed(1)};
${t?"vNormalMapUv = vMapUv;":""}`)},"ground-"+i),s}function Rx(r){let t=[],e=[],n=[],s=1*Math.sin(Math.PI/r);for(let o=0;o<r;o++){let l=o/r*Math.PI*2,c=(o+1)/r*Math.PI*2,h=(l+c)/2,f=Math.cos(l)*.5,u=-Math.sin(l)*.5,d=Math.cos(c)*.5,p=-Math.sin(c)*.5,v=Math.cos(h),g=-Math.sin(h),m=o*s,E=(o+1)*s,x=[[f,0,u,m],[d,0,p,E],[d,1,p,E],[f,1,u,m]];for(let _ of[0,1,2,0,2,3]){let y=x[_];t.push(y[0],y[1],y[2]),e.push(v,0,g),n.push(y[3],s)}t.push(0,1,0,f,1,u,d,1,p),e.push(0,1,0,0,1,0,0,1,0),n.push(0,0,0,0,0,0)}let a=new Dt;return a.setAttribute("position",new ht(t,3)),a.setAttribute("normal",new ht(e,3)),a.setAttribute("uv",new ht(n,2)),a}var Lx=[],Dx=[],Yf={meshes:0,instances:0},ze=class{constructor(t,e,n,{cell:i=2e3,dist:s=null,cast:a=!0,recv:o=!0,attrs:l={}}={}){Object.assign(this,{name:t,geo:e,mat:n,cell:i,dist:s,cast:a,recv:o,attrs:l,cells:new Map,n:0}),Lx.push(this)}add(t,e,n,i,s,a,o,l,c){let h=Math.floor((t+1e5)/this.cell)*8192+Math.floor((n+1e5)/this.cell),f=this.cells.get(h);if(!f){f={t:[],c:[],a:{}};for(let u in this.attrs)f.a[u]=[];this.cells.set(h,f)}f.t.push(t,e,n,i,s,a,o),f.c.push(l?l.r:1,l?l.g:1,l?l.b:1);for(let u in this.attrs){let d=c&&c[u],p=this.attrs[u];for(let v=0;v<p;v++)f.a[u].push(d?d[v]:0)}this.n++}finish(){let t=new Gt,e=new Ve,n=new Tn,i=new I,s=new I,a=new ct;for(let o of this.cells.values()){let l=o.t.length/7,c=this.geo.clone(),h=new Ai(c,this.mat,l);for(let f=0;f<l;f++){let u=f*7;i.set(o.t[u],o.t[u+1],o.t[u+2]),s.set(o.t[u+4],o.t[u+5],o.t[u+6]),e.setFromEuler(n.set(0,o.t[u+3],0)),h.setMatrixAt(f,t.compose(i,e,s)),h.setColorAt(f,a.setRGB(o.c[f*3],o.c[f*3+1],o.c[f*3+2]))}for(let f in this.attrs)c.setAttribute(f,new Yn(new Float32Array(o.a[f]),this.attrs[f]));h.computeBoundingSphere(),h.frustumCulled=!0,h.castShadow=this.cast,h.receiveShadow=this.recv,h.matrixAutoUpdate=!1,h.name=this.name,xe.add(h),Yf.meshes++,Yf.instances+=l,this.dist&&Dx.push({mesh:h,x:h.boundingSphere.center.x,z:h.boundingSphere.center.z,r:h.boundingSphere.radius,dist:this.dist})}this.cells=null}};function Nx(){for(let r of Lx)r.cells&&r.finish()}function Fx(r){let t=Ce.detail[Ce.level];for(let e of Dx){let n=Math.hypot(r.x-e.x,r.z-e.z)-e.r;e.mesh.visible=n<e.dist*t}}var Am=new Xe(1,1,1).translate(0,.5,0),Cx=Ix("box"),Px=Ix("prism"),Rm={grass:Ki(512,"vec4 bake(vec2 uv){ float h = fbmP(uv*48., 48., 5)*.6 + (1.-worleyP(uv*70., 70.))*.4; return vec4(mix(vec3(.035,.06,.016), vec3(.09,.135,.035), h), 1.); }",{srgb:!0}),paving:Ki(512,"vec4 bake(vec2 uv){ vec2 g = fract(uv*8.); float j = step(.03, g.x)*step(.03, g.y); float n = fbmP(uv*32., 32., 4); return vec4(vec3(.36,.35,.33)*(.8+.3*n)*(.75+.25*j), 1.); }",{srgb:!0}),asphalt:Ki(512,"vec4 bake(vec2 uv){ float n = fbmP(uv*64., 64., 5); float s = step(.93, h21(floor(uv*512.))); return vec4(vec3(.05,.052,.055)*(.8+.4*n) + s*.04, 1.); }",{srgb:!0})},qf={aFac:4,aFac2:4,aFac3:2},me={big:new ze("buildings",Am,Cx,{cell:2e3,attrs:qf}),small:new ze("houses",Am,Cx,{cell:1500,dist:9e3,attrs:qf}),oct:new ze("octagonal towers",Rx(8),Px,{cell:3e3,attrs:qf}),round:new ze("round towers",Rx(20),Px,{cell:3e3,attrs:qf}),gable:new ze("gable roofs",mw(),vw(),{cell:1500,dist:9e3,attrs:{aRf:4,aWall:3}}),hip:new ze("hip roofs",gw(),null,{cell:1500,dist:9e3,attrs:{aRf:4,aWall:3}}),lawn:new ze("lawns",new ei(1,1).rotateX(-Math.PI/2),Tm(Rm.grass,null,9,.95,"lawn"),{cell:1500,dist:12e3,cast:!1}),pave:new ze("paving",new ei(1,1).rotateX(-Math.PI/2),Tm(Rm.paving,null,12,.88,"pave"),{cell:2e3,dist:12e3,cast:!1}),asphalt:new ze("parking",new ei(1,1).rotateX(-Math.PI/2),Tm(Rm.asphalt,null,16,.9,"asph"),{cell:2e3,dist:12e3,cast:!1}),plant:new ze("rooftop plant",Am,Ue(new Ee({color:16777215,roughness:.7,metalness:.35})),{cell:1e3,dist:3500}),mast:new ze("spires",new pn(.35,1,1,8).translate(0,.5,0),Ue(new Ee({color:11843773,roughness:.35,metalness:.8})),{cell:3e3})};me.hip.mat=me.gable.mat;function Eo(r,t){let e=r.index?r.toNonIndexed():r.clone(),n=e.attributes.position,i=new Float32Array(n.count*3);for(let s=0;s<n.count;s++){let[a,o,l]=t(n.getX(s),n.getY(s),n.getZ(s));i[s*3]=a,i[s*3+1]=o,i[s*3+2]=l}return e.setAttribute("color",new ae(i,3)),e.computeVertexNormals(),e}function Zf(r){let t=[],e=[],n=[];for(let s of r){let a=s.attributes.position,o=s.attributes.normal,l=s.attributes.color;for(let c=0;c<a.count;c++)t.push(a.getX(c),a.getY(c),a.getZ(c)),e.push(o.getX(c),o.getY(c),o.getZ(c)),n.push(l.getX(c),l.getY(c),l.getZ(c))}let i=new Dt;return i.setAttribute("position",new ht(t,3)),i.setAttribute("normal",new ht(e,3)),i.setAttribute("color",new ht(n,3)),i}var Bx=()=>[.075,.06,.045];function yw(){let r=Eo(new pn(.17,.28,3.4,6).translate(0,1.7,0),Bx),t=(e,n,i,s)=>Eo(new fr(e,1).scale(1,.85,1).translate(n,i,s),(a,o,l)=>{let c=.55+.45*Math.min(1,Math.max(0,(o-3)/6)),h=.85+.15*Math.min(1,Math.hypot(a-n,l-s)/e),f=c*h;return[.07*f,.12*f,.04*f]});return Zf([r,t(2.6,0,6.3,0),t(2.1,1.3,5.2,.6),t(2,-1.1,5.4,-.7)])}function Mw(){let r=Eo(new pn(.14,.26,4,6).translate(0,2,0),Bx),t=(e,n,i)=>Eo(new di(e,n,8,1).translate(0,i,0),(s,a)=>{let o=.6+.4*Math.min(1,Math.max(0,(a-2)/12));return[.035*o,.07*o,.035*o]});return Zf([r,t(2.6,6.5,5.2),t(2,5.2,8.2),t(1.3,4.2,11.2)])}function Sw(){let r=(t,e)=>Eo(t,()=>e);return Zf([r(new Xe(1.78,.62,4.4).translate(0,.62,0),[1,1,1]),r(new Xe(1.6,.5,2.3).translate(0,1.18,.2),[.12,.14,.16]),r(new Xe(1.66,.3,3.9).translate(0,.2,0),[.06,.06,.06])])}function bw(){let r=(t,e)=>Eo(t,()=>e);return Zf([r(new Xe(2.5,2.7,13.6).translate(0,2.55,1.4),[1,1,1]),r(new Xe(2.5,2.9,2.4).translate(0,1.95,-6.7),[.8,.8,.82]),r(new Xe(2.4,.6,16).translate(0,.5,0),[.08,.08,.08])])}var Cm=(r,t,e)=>Ue(new Ee({vertexColors:!0,roughness:r,metalness:t}),null,e),Ux=Cm(.9,0,"vc"),Oi={tree:new ze("trees",yw(),Ux,{cell:800,dist:3600}),conifer:new ze("conifers",Mw(),Ux,{cell:800,dist:3600}),car:new ze("parked cars",Sw(),Cm(.32,.55,"vc-car"),{cell:800,dist:2400}),truck:new ze("trucks",bw(),Cm(.5,.3,"vc-truck"),{cell:1500,dist:4e3})},Ox=[new ct(1,1,1),new ct(1.15,1.1,.85),new ct(.85,1,.9),new ct(1.25,1.12,.8),new ct(.9,.95,1.05)];function Bi(r,t,e,n,i,s=!1){let a=Ox[Math.floor(i.f()*Ox.length)];(s?Oi.conifer:Oi.tree).add(r,t,e,i.f()*Math.PI*2,n,n*(.85+i.f()*.35),n,a)}var Oe={boxes:new Map,key:(r,t)=>(r+4096)*8192+(t+4096),n:{blocks:0,buildings:0,houses:0,terraces:0,towers:0},streets:[],lights:null},He={plate:.12,block:.2,lot:.24,drive:.28};function zx(){let{cx:r,cz:t,pitch:e}=gn,n=58,i=new zn(777),s=(G,X,C)=>new ct(G,X,C),a=s(1,1,1),o=(G,X=.06)=>s(G.r*(1+i.range(-X,X)),G.g*(1+i.range(-X,X)),G.b*(1+i.range(-X,X))),l=[s(1,.98,.94),s(.95,.93,.9),s(1,.96,.88),s(.9,.9,.92),s(.98,.94,.86)],c=[s(1,.95,.84),s(1,.86,.66),s(1,.8,.72),s(.92,.92,.92),s(.82,.88,.96),s(.86,.93,.82),s(1,1,1),s(.96,.9,.78)],h=[s(1,1,1),s(1,.96,.86),s(.98,.94,.74),s(.86,.87,.88),s(.72,.8,.88),s(.78,.86,.76),s(.92,.86,.76),s(.8,.76,.7),s(.62,.66,.7)],f=[s(.44,.18,.11),s(.13,.13,.14),s(.26,.17,.12),s(.17,.19,.22),s(.36,.15,.1),s(.1,.1,.11),s(.32,.29,.25)],u=[15264492,12172737,1842979,9051416,2375283,12890746,15921908,5002588,3099962].map(G=>new ct(G)),d=()=>i.chance(.12)?s(.95,.9,.62):s(i.range(.8,1),i.range(.88,1.05),i.range(.75,.92)),p=["res_brick","res_render","res_modern","res_yellow"],v=G=>G==="res_render"?i.pick(c):o(a,.07),g=(G,X)=>{let C=X.tileW/4,V=Math.max(1,Math.round(G/C));return G/V},m=(G,X,C,V,et,A,M,L=0)=>{let F=Oe.key(G,X),z=Oe.boxes.get(F);z||(z=[],Oe.boxes.set(F,z)),z.push({x:C,z:V,w:et,d:A,h:M,r:L})},E=new Map,x=(G,X)=>G*65536+X;for(let G of Vs)for(let[X,C]of G.pts){let V=x(Math.floor(X/100),Math.floor(C/100));E.has(V)||E.set(V,[]),E.get(V).push(X,C,G.width)}let _=(G,X,C)=>{let V=Math.floor(G/100),et=Math.floor(X/100),A=Math.ceil((C+40)/100);for(let M=V-A;M<=V+A;M++)for(let L=et-A;L<=et+A;L++){let F=E.get(x(M,L));if(F){for(let z=0;z<F.length;z+=3)if(Math.hypot(F[z]-G,F[z+1]-X)<C+F[z+2]/2+8)return!0}}return!1},y=(G,X,C,V,et,A,M)=>{let L=ve[M.fac],F=ve[M.gf||M.fac],z=ve[M.roof||"roof_gravel"],Q=ve[M.frontL||M.gf||M.fac],rt=M.gH||0,W=M.par===void 0?1.1:M.par,$=M.y0||0,dt=rt+(M.floors||0)*L.storey+W;return(M.small?me.small:me.big).add(C,$,V,0,et,dt,A,M.tint||a,{aFac:[L.i,F.i,rt,z.i],aFac2:[W,i.int(0,977),M.bayX||g(et,L),M.bayZ||g(A,L)],aFac3:[M.front||0,Q.i]}),m(G,X,C,V,et,A,$+dt),Oe.n.buildings++,$+dt},S=(G,X,C,V,et,A,M)=>{let L=ve[A.fac],F=ve[A.gf||A.fac],z=ve[A.roof||"roof_dark"],Q=A.gH||0,rt=A.par===void 0?1.2:A.par,W=A.y0||0,$=Q+A.floors*L.storey+rt,dt=et*Math.sin(Math.PI/M),Et=dt/Math.max(1,Math.round(dt/(L.tileW/4)));return(M===8?me.oct:me.round).add(C,W,V,0,et,$,et,A.tint||a,{aFac:[L.i,F.i,Q,z.i],aFac2:[rt,i.int(0,977),Et,Et],aFac3:[0,F.i]}),m(G,X,C,V,et,et,W+$,et/2),Oe.n.buildings++,W+$},w=(G,X,C,V,et,A)=>{for(let M=0;M<A;M++){let L=i.range(1.6,4.2);me.plant.add(G+i.range(-.5,.5)*Math.max(0,C-L-2),et,X+i.range(-.5,.5)*Math.max(0,V-L-2),0,L,i.range(1.1,2.6),L*i.range(.6,1.4),o(s(.66,.68,.7),.1))}},b=(G,X,C,V)=>Oi.car.add(G,He.plate,X,C,1,1,1,V||i.pick(u)),T=(G,X,C,V,et=He.block,A)=>me.lawn.add(G,et,X,0,C,1,V,A||d()),P=(G,X,C,V,et=He.block,A)=>me.pave.add(G,et,X,0,C,1,V,A||o(a,.06)),D=(G,X,C,V,et=He.block)=>me.asphalt.add(G,et,X,0,C,1,V,o(s(.85,.85,.85),.05)),U=(G,X)=>{let C=bo.uWall.value[ve[G].i];return s(C.x*X.r,C.y*X.g,C.z*X.b)},O=(G,X,C,V,et,A,M,L,F,z=.45,Q=!1)=>{let rt=et/2*Math.tan(M*an);return(Q?me.hip:me.gable).add(G,X,C,A,V+2*z,rt,et+2*z,L,{aRf:[z,0,0,0],aWall:[F.r,F.g,F.b]}),X+rt},N=(G,X,C,V,et=2.2)=>me.mast.add(G,X,C,0,et,V,et,a),k=(G,X,C,V,et,A,M)=>{let L=i.weighted([["box",7],["oct",1.3],["round",1]]),F=L==="box"?i.pick(["cw_blue","cw_dark","cw_green","cw_blue","office_ribbon","office_grid","cw_green","cw_bronze"]):i.pick(["cw_blue","cw_green","cw_dark","cw_bronze"]),z=F.startsWith("cw")?o(a,.05):i.pick(l);if(M){let It=i.pick(["office_stone","office_grid","office_ribbon","office_stone"]),Xt=y(G,X,C,V,et-2,A-2,{fac:It,gf:"gf_shop",gH:5.5,floors:2+i.int(0,2),par:1.2,tint:i.pick(l)});w(C,V,et-2,A-2,Xt,3)}else P(C,V,et,A,He.block+.02,s(1.1,1.08,1.04));let Q=Math.min(Math.max(Math.min(et,A)-i.range(8,22),26),56),rt=Math.min(Math.max(Q*i.range(.78,1.12),24),A-6);Q=Math.min(Q,et-6);let W=22+Math.round(56*Math.pow(i.f(),1.7)),$=W>44&&i.chance(.65)?[[.58,1],[.26,.86],[.16,.7]]:W>30&&i.chance(.4)?[[.72,1],[.28,.82]]:[[1,1]],dt=0,Et=W;$.forEach(([It,Xt],B)=>{let vt=B===$.length-1?Et:Math.round(W*It);Et-=vt;let nt={y0:dt,fac:F,gf:B===0?"gf_lobby":F,gH:B===0?6:0,floors:vt,par:1.2,roof:"roof_dark",tint:z};dt=(L==="box"?y(G,X,C,V,Q*Xt,rt*Xt,nt):S(G,X,C,V,Math.min(Q,rt)*Xt,nt,L==="oct"?8:20))-1.2});let mt=$[$.length-1][1],xt=Math.min(Q,rt)*mt*i.range(.45,.62),wt=L==="box"?y(G,X,C,V,Q*mt*i.range(.5,.7),rt*mt*i.range(.5,.7),{y0:dt,fac:"office_grid",floors:2,par:.8,tint:i.pick(l)}):S(G,X,C,V,xt,{y0:dt,fac:"office_grid",floors:2,par:.8,roof:"roof_gravel",tint:i.pick(l)},L==="oct"?8:20);dt>200&&i.chance(.35)?N(C,wt,V,dt*i.range(.08,.16)):i.chance(.3)&&me.mast.add(C+i.range(-4,4),wt,V+i.range(-4,4),0,.9,i.range(12,30),.9,a),Oe.n.towers++},J=(G,X,C,V,et,A)=>{y(G,X,C,V,112,112,{fac:"office_stone",gf:"gf_shop",gH:6,floors:3,par:1.2,tint:i.pick(l)});let M=i.pick(["cw_blue","cw_green","cw_dark"]),L=o(a,.04),F=Math.round((et-6)/4),z=0,Q=F,rt=i.range(60,66);[[.56,1],[.28,.8],[.16,.62]].forEach(([W,$],dt)=>{let Et=dt===2?Q:Math.round(F*W);Q-=Et;let mt={y0:z,fac:M,gf:dt===0?"gf_lobby":M,gH:dt===0?6:0,floors:Et,par:1.4,roof:"roof_dark",tint:L};z=(A==="box"?y(G,X,C,V,rt*$,rt*$,mt):S(G,X,C,V,rt*$,mt,A==="oct"?8:20))-1.4}),N(C,z+1.4,V,et*.16,3),Oe.n.towers++},Z=(G,X,C,V,et,A,M,L,F)=>{let z=y(G,X,C,V,et,A,{fac:M,gf:"gf_shop",gH:5,floors:L,par:1.2,tint:F,roof:i.pick(["roof_gravel","roof_dark"])});w(C,V,et,A,z,1+i.int(0,2))},ut=(G,X,C,V)=>{let et=i.f(),A=et<.35?[[C,V,116,116]]:et<.75?i.chance(.5)?[[C-29,V,58,116],[C+29,V,58,116]]:[[C,V-29,116,58],[C,V+29,116,58]]:[[C-29,V-29,58,58],[C+29,V-29,58,58],[C-29,V+29,58,58],[C+29,V+29,58,58]];for(let[M,L,F,z]of A){let Q=i.f();if(F>=50&&z>=50&&Q<.62)k(G,X,M,L,F,z,i.chance(.7));else if(Q<.92)Z(G,X,M,L,F-2,z-2,i.pick(["office_stone","office_ribbon","office_grid","res_brick","res_yellow"]),6+i.int(0,12),i.pick(l));else{P(M,L,F,z,He.block+.02,s(1.12,1.1,1.05));for(let rt=0;rt<4;rt++)Bi(M+i.range(-F/2+5,F/2-5),He.block,L+i.range(-z/2+5,z/2-5),i.range(.8,1.05),i)}}},j=(G,X,C,V,et,A)=>{let M=i.range(13,17),L=et<2200?6:5,F=et<2200?10:8,z=[i.pick(p),i.pick(p)],Q=i.chance(.6),rt=[[C,V-n+M/2,n*2,"x",2],[C,V+n-M/2,n*2,"x",1],[C-n+M/2,V,n*2-2*M,"z",4],[C+n-M/2,V,n*2-2*M,"z",3]];for(let[$,dt,Et,mt,xt]of rt){let wt=-Et/2;for(;wt<Et/2-4;){let It=Math.min(i.range(16,34),Et/2-wt);Et/2-wt-It<10&&(It=Et/2-wt);let Xt=wt+It/2;if(wt+=It,i.chance(.05))continue;let B=mt==="x"?$+Xt:$,vt=mt==="x"?dt:dt+Xt,nt=mt==="x"?It-.2:M,yt=mt==="x"?M:It-.2;if(A&&_(B,vt,Math.hypot(nt,yt)/2))continue;let St=z[i.chance(.5)?0:1],ft=L+i.int(0,F-L),Lt=y(G,X,B,vt,nt,yt,{fac:St,gf:"gf_res",gH:3.6,frontL:Q?"gf_shop":"gf_res",front:xt,floors:ft,par:1,tint:v(St),roof:i.pick(["roof_gravel","roof_dark","roof_gravel"])});i.chance(.3)&&w(B,vt,nt,yt,Lt,1+i.int(0,1))}}let W=n*2-2*M-2;if(i.chance(.65)){T(C,V,W,W);for(let $=0;$<3+i.int(0,4);$++)Bi(C+i.range(-W/2+4,W/2-4),He.block,V+i.range(-W/2+4,W/2-4),i.range(.8,1.1),i)}else{D(C,V,W,W);for(let $=0;$<12;$++)b(C+i.range(-W/2+4,W/2-4),V+i.range(-W/2+4,W/2-4),i.chance(.5)?0:Math.PI/2)}},at=(G,X,C,V)=>{T(C,V,116,116);let et=i.range(24,32),A=et*i.range(.8,1.1),M=i.pick(["res_modern","res_render","res_brick","res_modern"]);y(G,X,C+i.range(-12,12),V+i.range(-12,12),et,A,{fac:M,gf:"gf_res",gH:4.2,floors:16+i.int(0,20),par:1.2,tint:v(M)});for(let L=0;L<10;L++){let F=i.range(0,si),z=i.range(26,52);Bi(C+Math.cos(F)*z,He.block,V+Math.sin(F)*z,i.range(.8,1.15),i)}Oe.n.towers++},ot=(G,X,C,V,et)=>{let A=i.range(2.5,5),M=i.range(10,13),L=i.range(5.6,7.2),F=i.pick([2,3,3,4]),z=i.chance(.55),Q=i.chance(.55),rt=Q?"row_brick":"row_paint",W=Q?"gf_row_brick":"gf_row_paint",$=n-A-M/2,dt=Q?o(a,.08):i.pick(c),Et=i.pick(f),mt=U(rt,dt);T(C,V,116,116);let xt=[[C,V-$,n*2-2*A,"x",2],[C,V+$,n*2-2*A,"x",1],[C-$,V,n*2-2*(A+M)-8,"z",4],[C+$,V,n*2-2*(A+M)-8,"z",3]];for(let[It,Xt,B,vt,nt]of xt){let yt=-B/2;for(;yt<B/2-2*L;){let St=i.chance(.12),ft=St?1:4+i.int(0,5),Lt=St?i.range(16,22):ft*L;if(yt+Lt>B/2&&(ft=Math.floor((B/2-yt)/L),Lt=ft*L,ft<2))break;let Ot=yt+Lt/2;yt+=Lt+(i.chance(.4)?i.range(3,6):0);let he=vt==="x"?It+Ot:It,ie=vt==="x"?Xt:Xt+Ot,_n=vt==="x"?Lt:M,Ln=vt==="x"?M:Lt;if(et&&_(he,ie,Lt/2+M))continue;if(St){let ai=i.pick(p);y(G,X,he,ie,_n,Ln,{fac:ai,gf:"gf_res",frontL:"gf_shop",front:nt,gH:4.2,floors:3+i.int(0,1),par:1,tint:v(ai)});continue}let qs=L/2,xi=y(G,X,he,ie,_n,Ln,{fac:rt,gf:W,gH:3,floors:F-1,par:z?0:.9,tint:dt,roof:"roof_dark",small:!0,bayX:qs,bayZ:qs});z&&O(he,xi,ie,Lt,M,vt==="x"?0:Math.PI/2,i.range(32,40),Et,mt,.3),Oe.n.terraces++}}let wt=n*2-2*(A+M)-4;for(let It=0;It<4+i.int(0,5);It++)Bi(C+i.range(-wt/2+3,wt/2-3),He.block,V+i.range(-wt/2+3,wt/2-3),i.range(.7,1.1),i)},Ht=(G,X,C,V,et,A)=>{let M=(G*7+X*3&1)===0,L=i.range(18,24)*(et?1.35:1),F=Math.max(3,Math.floor(116/L)),z=116/F,Q=(rt,W)=>M?[C+rt,V+W]:[C+W,V+rt];T(C,V,116,116,He.block,d());for(let rt of[-1,1])for(let W=0;W<F;W++){if(et&&i.chance(.3))continue;let $=-n+z*(W+.5),[dt,Et]=Q($,rt*n/2);if(A&&_(dt,Et,z))continue;i.chance(.5)&&T(dt,Et,M?z-.4:n-.4,M?n-.4:z-.4,He.lot,d());let mt=Math.min(z-4.5,i.range(10,15)),xt=i.range(8,12),wt=i.range(6,9),It=i.chance(.55)?2:1,[Xt,B]=Q($+i.range(-1,1),rt*(n-wt-xt/2)),vt=M?mt:xt,nt=M?xt:mt,yt=M?rt>0?1:2:rt>0?3:4,St=i.pick(h),ft=mt/4,Lt=xt/Math.max(2,Math.round(xt/3)),Ot=y(G,X,Xt,B,vt,nt,{fac:"house_siding",gf:"gf_house_side",frontL:"gf_house",front:yt,gH:3.1,floors:It-1,par:0,tint:St,small:!0,bayX:M?ft:Lt,bayZ:M?Lt:ft});O(Xt,Ot,B,mt,xt,M?0:Math.PI/2,i.range(28,40),i.pick(f),U("house_siding",St),.45,i.chance(.3)),Oe.n.houses++;let he=i.chance(.5)?-1:1,ie=$+he*(mt/2+3.2);if(i.chance(.45)&&Math.abs(ie)+3.1<n){let[xi,ai]=Q(ie,rt*(n-wt-3.4)),hh=y(G,X,xi,ai,M?6.2:6.6,M?6.6:6.2,{fac:"house_siding",gf:"gf_house_side",frontL:"gf_garage",front:yt,gH:3,floors:0,par:0,tint:St,small:!0,bayX:M?1.55:1.65,bayZ:M?1.65:1.55});O(xi,hh,ai,6.6,6.2,M?Math.PI/2:0,i.range(22,30),i.pick(f),U("house_siding",St),.3)}let _n=Math.abs(ie)+3.1<n?ie:$-he*(mt/2+2),[Ln,qs]=Q(_n,rt*(n-(wt+6)/2));if(P(Ln,qs,M?3.4:wt+6,M?wt+6:3.4,He.drive,s(.95,.95,.94)),i.chance(.5)){let[xi,ai]=Q(_n,rt*(n-2.8));Oi.car.add(xi,He.drive,ai,M?Math.PI/2:0,1,1,1,i.pick(u))}for(let xi=0;xi<i.int(0,2);xi++){let[ai,Ys]=Q($+i.range(-z/2+2,z/2-2),rt*i.range(3,n-wt-xt-2));Bi(ai,He.lot,Ys,i.range(.7,1.2),i,i.chance(.25))}}},Ft=(G,X,C,V,et)=>{D(C,V,116,116);let A=i.chance(.5)?[[C-29,V,52,i.range(70,104)],[C+29,V,52,i.range(60,100)]]:[[C+i.range(-6,6),V+i.range(-6,6),i.range(64,104),i.range(50,100)]];for(let[M,L,F,z]of A)if(!(et&&_(M,L,Math.hypot(F,z)/2))&&(y(G,X,M,L,F,z,{fac:"ind_metal",gf:"gf_dock",gH:i.range(4.6,5.6),floors:1,par:.7,roof:"roof_light",tint:i.pick([s(1,1,1),s(.86,.92,1),s(1,.97,.9),s(.8,.84,.86)])}),z/2+11<n))for(let Q=0;Q<i.int(0,3);Q++)Oi.truck.add(M+i.range(-F/2+10,F/2-10),He.block,L+(z/2+9)*(i.chance(.5)?-1:1),0,1,1,1,i.pick([s(1,1,1),s(.9,.2,.15),s(.2,.35,.7)]));for(let M=0;M<10;M++)b(C+i.range(-50,50),V+i.range(-50,50),i.chance(.5)?0:Math.PI/2)},fe=(G,X,C)=>{T(G,X,116,116,He.block,s(.95,1.05,.9));for(let V=0;V<(C?26:14);V++)Bi(G+i.range(-54,54),He.block,X+i.range(-54,54),i.range(.8,1.4),i,i.chance(.2));P(G,X,116,4,He.lot,s(1.05,1.02,.95)),P(G,X,4,116,He.lot,s(1.05,1.02,.95))},te=(G,X,C,V,et)=>{for(let[A,M]of[["x",-1],["x",1],["z",-1],["z",1]]){for(let L=-52;L<=52;L+=5.9){if(!i.chance(C))continue;let F=M*65.2,z=A==="x"?G+L:G+F,Q=A==="x"?X+F:X+L;et&&_(z,Q,3)||b(z,Q,A==="x"?Math.PI/2:0)}if(V)for(let L=-54+i.range(0,V);L<=54;L+=V*i.range(.85,1.15)){let F=M*61,z=A==="x"?G+L:G+F,Q=A==="x"?X+F:X+L;et&&_(z,Q,3)||Bi(z,He.plate,Q,i.range(.75,1),i)}}},jt={CBD:0,INNER:1,URBAN:2,SUBURB:3,IND:4},tt={"0,0":[520,"box"],"1,0":[455,"round"],"-1,1":[420,"oct"],"2,-1":[380,"box"],"-2,-1":[405,"round"]},st=Math.ceil((gn.r+1800)/e),Mt=[];for(let G=-st;G<=st;G++)for(let X=-st;X<=st;X++){let C=r+G*e,V=t+X*e,et=Math.hypot(G,X)*e,A=Math.atan2(X,G);if(et>yr(A)-70)continue;let M=xm(A),L=_(C,V,n*1.42),F=Cn(G*.06+3,X*.06+11,3)-.5,z=et>M-60?jt.SUBURB:et<1250+500*F?jt.CBD:et>2400&&Cn(G*.05+31,X*.05+17,3)>.64?jt.IND:et<2900+900*F?jt.INNER:et<Math.min(4900+1200*F,M-900)?jt.URBAN:jt.SUBURB;Oe.n.blocks++,Mt.push(G,X);let Q=tt[G+","+X];if(Q){J(G,X,C,V,Q[0],Q[1]),te(C,V,.3,24,L);continue}let rt=Cn(G*.11+71,X*.11+5,2)>.72&&z!==jt.CBD&&et<M-500;if(rt||i.chance(z===jt.CBD?.04:.05)){fe(C,V,rt),te(C,V,z===jt.SUBURB?0:.2,18,L);continue}if(z===jt.CBD)ut(G,X,C,V),te(C,V,.45,22,L);else if(z===jt.INNER){if(i.chance(.12))at(G,X,C,V);else if(i.chance(.06)){D(C,V,116,116);for(let W=0;W<70;W++)b(C-50+W%10*11,V-44+Math.floor(W/10)*13,0)}else j(G,X,C,V,et,L);te(C,V,.4,15,L)}else z===jt.URBAN?(ot(G,X,C,V,L),te(C,V,.35,14,L)):z===jt.IND?(Ft(G,X,C,V,L),te(C,V,.1,0,L)):(Ht(G,X,C,V,et>M+400,L),te(C,V,.06,20,L))}let Zt=Mo(1024,1024,(G,X,C)=>{let V=X/150,et=22*V,A=et/2;G.fillStyle="#4a4d51",G.fillRect(0,0,X,C);for(let M=0;M<9e3;M++){let L=Math.random()*50|0;G.fillStyle=`rgba(${L},${L},${L},0.12)`,G.fillRect(Math.random()*X,Math.random()*C,2,2)}G.fillStyle="#8f9196",G.fillRect(A,A,X-et,C-et),G.fillStyle="#6f7275",G.fillRect(A+6*V,A+6*V,X-et-12*V,C-et-12*V),G.strokeStyle="rgba(230,230,220,.8)",G.setLineDash([3*V,6*V]),G.lineWidth=2,G.beginPath();for(let M of[0,X])G.moveTo(0,M),G.lineTo(X,M),G.moveTo(M,0),G.lineTo(M,C);G.stroke(),G.setLineDash([]),G.fillStyle="rgba(235,235,228,.85)";for(let[M,L]of[[0,0],[X,0],[0,C],[X,C]])for(let F=-3;F<=3;F++)G.fillRect(M-A*.9,L+F*3*V-V*.7,A*1.8,V*1.4),G.fillRect(M+F*3*V-V*.7,L-A*.9,V*1.4,A*1.8)}),Ct=[],$t=[],ge=[],lt=new Map,pt=[],_t=(G,X)=>{let C=(G+4096)*8192+(X+4096),V=lt.get(C);if(V===void 0){V=Ct.length/3,lt.set(C,V);let et=(G-.5)*e,A=(X-.5)*e;Ct.push(et,0,A),$t.push((et-75)/e,(A-75)/e),pt.push(r+et,9,t+A)}return V};for(let G=0;G<Mt.length;G+=2){let X=Mt[G],C=Mt[G+1],V=_t(X,C),et=_t(X+1,C),A=_t(X+1,C+1),M=_t(X,C+1);ge.push(V,M,A,V,A,et)}let gt=new Dt;gt.setAttribute("position",new ht(Ct,3)),gt.setAttribute("normal",new ht(new Float32Array(Ct.length).map((G,X)=>X%3===1?1:0),3)),gt.setAttribute("uv",new ht($t,2)),gt.setIndex(ge),gt.computeBoundingSphere();let bt=Ue(new Ee({map:Zt,roughness:.9,metalness:0}),G=>{G.uniforms.uNight=un.night,G.fragmentShader=G.fragmentShader.replace("#include <common>",`#include <common>
uniform float uNight;`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
{ vec2 pm = vMapUv * ${e.toFixed(1)}; float pool = 0.;
  for (int a = 0; a < 2; a++) { vec2 q = a == 0 ? pm : pm.yx; float across = q.y - floor(q.y / ${e.toFixed(1)} + .5) * ${e.toFixed(1)};
    float along = q.x - (floor((q.x - 15.) / 30. + .5) * 30. + 15.); float dk = abs(across) - 11.;
    pool += exp(-(along * along + dk * dk) / 55.); }
  pool *= mix(1., .45, smoothstep(4500., 6500., length(pm + 75.)));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .78, .5) * min(pool, 1.2) * uNight * .3; }`)},"plate"),qt=new ne(gt,bt);qt.position.set(r,He.plate,t),qt.receiveShadow=!0,qt.name="city-plate",xe.add(qt);{let G=[],X=[],C=[],V=new Set;for(let et=0;et<Mt.length;et+=2){let A=Mt[et],M=Mt[et+1],L=r+A*e,F=t+M*e,z=Cn(A*.07+40,M*.07-3,2)>.38,Q=z?[1.6,.78,.24]:[1.1,1.1,1.05];for(let[rt,W]of[[-1,"n"],[1,"s"],[-1,"w"],[1,"e"]]){let $=W==="n"||W==="s"?"h"+(M+(rt>0?1:0))+","+A:"v"+(A+(rt>0?1:0))+","+M;if(V.has($))continue;V.add($);let dt=Math.hypot(A,M)*e>5200;for(let Et=-60;Et<=60;Et+=30)for(let mt of[-11,11]){if(dt&&mt>0)continue;let xt=W==="n"||W==="s",wt=xt?L+Et:L+rt*75+mt,It=xt?F+rt*75+mt:F+Et;G.push(wt,8.5,It),X.push(...Q),C.push(.7)}}}Oe.lights=Xf("street-lamps",{pos:G,col:X,size:C},{day:0,maxPx:14,minPx:1.2})}let Wt=new Map;for(let G=0;G<Mt.length;G+=2){let X=Mt[G],C=Mt[G+1];for(let[V,et,A]of[["z"+C,X,X],["x"+X,C,C]]){let M=Wt.get(V);M?(M[0]=Math.min(M[0],et),M[1]=Math.max(M[1],A)):Wt.set(V,[et,A])}}for(let[G,[X,C]]of Wt){if(C-X<3)continue;let V=+G.slice(1),et=(X-.5)*e,A=(C+.5)*e,M=G[0]==="z"?[[r+et,t+(V-.5)*e],[r+A,t+(V-.5)*e]]:[[r+(V-.5)*e,t+et],[r+(V-.5)*e,t+A]];Oe.streets.push({pts:M,width:22,kind:"street",traffic:9,y:He.plate+.02})}return Oe.count=Oe.n.buildings,Oe}Oe.night=r=>{bo.uNight.value=r};Oe.hit=(r,t,e)=>{let n=Math.round((r-gn.cx)/gn.pitch),i=Math.round((e-gn.cz)/gn.pitch),s=Oe.boxes.get(Oe.key(n,i));if(!s)return!1;for(let a of s)if(!(t>a.h+.5)){if(a.r){if(Math.hypot(r-a.x,e-a.z)<a.r+1)return!0}else if(Math.abs(r-a.x)<a.w/2+1&&Math.abs(e-a.z)<a.d/2+1)return!0}return!1};var zi={boxes:[],stands:[],lights:null,pavedRects:[]},Ws={runway:.16,taxi:.13,apron:.1},oh=30,Im=[-1570,-900,-300,300,900,1570],Hx=[-700,-150,350],Lm=[-900,-815,-730,-645,-560,-475,-390,-305],Xs=-545,Pm=-330,Dm=[];for(let r=In.x0+60;r<In.x1;r+=160)Dm.push(r);function Ew(){let r=document.createElement("canvas");r.width=960,r.height=360;let t=r.getContext("2d");t.fillStyle="#fff";let e='700 500px "Arial Narrow", "Helvetica Neue", Arial, sans-serif',n=(s,a)=>{t.save(),t.translate(a,356),t.scale(.43,1),t.font=e,t.textAlign="center",t.textBaseline="alphabetic",t.fillText(s,0,0),t.restore()};n("0",120),n("9",360),n("2",600),n("7",840);let i=new fi(r);return i.colorSpace=Je,i.anisotropy=8,i.generateMipmaps=!0,i.minFilter=mn,i}function ww(){let r=Ki(512,`vec4 bake(vec2 uv){
    float agg = fbmP(uv * 160., 160., 3), stain = fbmP(uv * 6., 6., 5), crack = worley2P(uv * 14., 14.).y - worley2P(uv * 14., 14.).x;
    float c = .92 + .16 * agg - .18 * smoothstep(.55, .8, stain) - .25 * (1. - smoothstep(.0, .015, crack)) * step(.6, fbmP(uv * 3. + 5., 3., 3));
    return vec4(c, stain, agg, 1.); }`),t=Ew(),e=new Ee({roughness:.85,metalness:0});return e.name="pavement",Ue(e,n=>{Object.assign(n.uniforms,{uDet:{value:r},uDesig:{value:t},uNight:un.night}),n.vertexShader=n.vertexShader.replace("#include <common>",`#include <common>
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
    pav = vec3(.27, .265, .25) * (.9 + .14 * slab) * (.94 + .12 * d2.b);
    float nearStand = cov1(vW.y, 20., ${Xs}., ${Xs+70}.);
    pav *= 1. - .35 * nearStand * smoothstep(.45, .75, d1.g) ;                                       // oil and tyre stains on the stands
    float wx = max(fwidth(vW.x) * .5, .004), wz = max(fwidth(vW.y) * .5, .004);
    float joint = max(pulse(vW.x + .02, wx, 5., .04), pulse(vW.y + .02, wz, 5., .04));
    pav *= 1. - .35 * joint;
    float m = cov1(vW.y, wz, ${Pm-.25}, ${Pm+.25}) * cov1(vW.x, wx, ${In.x0+30}., ${In.x1-30}.);
    ${Lm.map(i=>`m += cov1(vW.x, wx, ${i-.25}, ${i+.25}) * cov1(vW.y, wz, ${Xs}., ${Pm}.) + cov1(abs(vW.x - (${i}.)), wx, 0., 3.) * cov1(vW.y, wz, ${Xs-.5}, ${Xs}.);`).join(`
    `)}
    paint = clamp(m, 0., 1.); paintCol = vec3(.78, .52, .04);
    pRough = .9;
  }
  pav *= det * (.92 + .16 * stain);
  diffuseColor.rgb = mix(pav, paintCol * (.9 + .1 * det), paint * .92);
  pRough = mix(pRough, .6, paint);
}`).replace("#include <roughnessmap_fragment>","float roughnessFactor = pRough;").replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
{ float pool = 0.;
  for (int k = 0; k < ${Dm.length}; k++) { vec2 q = vW - vec2(${In.x0+60}. + float(k) * 160., ${In.z0+8}.); pool += exp(-dot(q, q) / 4000.); }
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .82, .6) * pool * uNight * .25; }`)},"pavement")}function Tw(){let r=[],t=[],e=[],n=[],i=(l,c,h,f,u,d,p,v,g=!1,m=!1)=>{let E=u==="x"?h-l:f-c,x=u==="x"?f-c:h-l,_=Math.max(1,Math.ceil(E/40)),y=r.length/3;zi.pavedRects.push([l,c,h,f]);for(let S=0;S<=_;S++)for(let w=0;w<=2;w++){let b=S/_*E,T=(w/2-.5)*x,P=u==="x"?l+b:(l+h)/2+T,D=u==="x"?(c+f)/2+T:c+b;r.push(P,p,D);let U=g?v-b:v+b;t.push(d===0?U:Math.abs(U),u==="x"?D-(c+f)/2:P-(l+h)/2,d===1&&!m?-1:E,x),e.push(d)}for(let S=0;S<_;S++)for(let w=0;w<2;w++){let b=y+S*3+w,T=b+3;n.push(b,b+1,T,T,b+1,T+1)}},s=$r;i(s.x0,-oh,s.x1,oh,"x",0,Ws.runway,0),i(-1581.5,Jr-11.5,1581.5,Jr+11.5,"x",1,Ws.taxi,0);for(let l of Im)i(l-11.5,Jr+11.5,l+11.5,-oh,"z",1,Ws.taxi,-oh-(Jr+11.5),!0,!0);for(let l of Hx)i(l-11.5,In.z1,l+11.5,Jr-11.5,"z",1,Ws.taxi,0);i(In.x0,In.z0,In.x1,In.z1,"x",2,Ws.apron,0);let a=new Dt;a.setAttribute("position",new ht(r,3)),a.setAttribute("normal",new ht(new Float32Array(r.length).map((l,c)=>c%3===1?1:0),3)),a.setAttribute("aP",new ht(t,4)),a.setAttribute("aK",new ht(e,1)),a.setIndex(n),a.computeBoundingSphere();let o=new ne(a,ww());o.receiveShadow=!0,o.name="airfield-pavement",xe.add(o)}var Aw=new ze("fuel tanks",new pn(.5,.5,1,32).translate(0,.5,0),Ue(new Ee({color:15330284,roughness:.45,metalness:.3})),{cell:3e3});function Rw(){let r=new zn(9090),t=new ct(1,1,1),e=(o,l,c,h,f)=>{let u=ve[f.fac],d=ve[f.gf||f.fac],p=ve[f.roof||"roof_light"],v=ve[f.frontL||f.gf||f.fac],g=f.gH||0,m=f.par??1.2,E=f.y0||0,x=g+(f.floors||0)*u.storey+m,_=y=>{let S=u.tileW/4;return y/Math.max(1,Math.round(y/S))};return me.big.add(o,E,l,0,c,x,h,f.tint||t,{aFac:[u.i,d.i,g,p.i],aFac2:[m,r.int(0,977),f.bayX||_(c),f.bayZ||_(h)],aFac3:[f.front||0,v.i]}),zi.boxes.push({x:o,z:l,w:c,d:h,h:E+x}),E+x},n=(o,l,c,h,f)=>{let u=ve[h.fac],d=ve[h.gf||h.fac],p=ve[h.roof||"roof_dark"],v=h.gH||0,g=h.par??1.2,m=h.y0||0,E=v+h.floors*u.storey+g,x=c*Math.sin(Math.PI/f),_=x/Math.max(1,Math.round(x/(u.tileW/4)));return(f===8?me.oct:me.round).add(o,m,l,0,c,E,c,h.tint||t,{aFac:[u.i,d.i,v,p.i],aFac2:[g,r.int(0,977),_,_],aFac3:[0,d.i]}),zi.boxes.push({x:o,z:l,w:c,d:c,h:m+E}),m+E};e(-620,-617.5,660,55,{fac:"terminal",gf:"gf_lobby",gH:6,floors:3,par:1.4,front:1,roof:"roof_light"}),e(-620,-672,360,54,{fac:"cw_blue",gf:"gf_lobby",gH:6,floors:5,par:1.6,roof:"roof_light"});for(let o of Lm)me.plant.add(o-9,3.2,-569,0,3.4,3,42,new ct(.78,.8,.82)),me.plant.add(o-9,0,-552,0,1.2,3.2,1.2,new ct(.35,.36,.38)),zi.stands.push({x:o,z:Xs});e(-200,-650,34,22,{fac:"office_ribbon",gf:"gf_lobby",gH:6,floors:1,par:1});let i=n(-200,-640,10,{fac:"office_stone",floors:13,par:.3,roof:"roof_gravel",tint:new ct(.9,.9,.92)},20),s=n(-200,-640,17,{y0:i,fac:"cw_dark",floors:1,par:1.4,roof:"roof_dark"},8);me.mast.add(-200,s,-640,0,.8,14,.8,t);for(let o of[170,290,410]){let l=e(o,-612,100,80,{fac:"ind_metal",gf:"ind_metal",gH:20,frontL:"gf_hangar",front:1,floors:1,par:0,roof:"roof_light",bayX:6,tint:new ct(.92,.95,1)});me.gable.add(o,l,-612,Math.PI/2,81,100/2*Math.tan(9*Math.PI/180),101,new ct(.55,.58,.6),{aRf:[.5,0,0,0],aWall:[.42,.45,.48]})}for(let[o,l]of[[610,-610],[650,-610],[610,-655],[650,-655]])Aw.add(o,0,l,0,30,14,30,t),zi.boxes.push({x:o,z:l,w:30,d:30,h:14});me.asphalt.add(-525,.08,-575,0,850,1,30,t),me.asphalt.add(-540,.08,-715,0,840,1,30,t),me.asphalt.add(-150,.08,-845,0,30,1,230,t),me.asphalt.add(-570,.06,-838,0,740,1,185,t);let a=[15264492,12172737,1842979,9051416,2375283,12890746,15921908,5002588].map(o=>new ct(o));for(let o=0;o<12;o++)for(let l=0;l<140;l++)r.chance(.25)||Oi.car.add(-930+l*5.2,.08,-752-o*15-o%2*1,o%2?Math.PI:0,1,1,1,r.pick(a));for(let o of Lm)r.chance(.7)&&Oi.truck.add(o+r.range(18,26),Ws.apron,Xs+r.range(10,40),Math.PI/2*(r.chance(.5)?1:-1),.55,.8,.45,new ct(1,.85,.2))}function Cw(){let r=[],t=[],e=[],n=[],i=[],s=(d,p,v,g,m,E=0,x=-1)=>{r.push(d,p,v),t.push(g[0],g[1],g[2]),e.push(m),n.push(E),i.push(x)},a=[5,4.6,3.8],o=[5,3.4,.9],l=[.3,5,1.4],c=[5,.25,.15],h=[.35,.6,5],f=$r,u=f.x1-f.x0;for(let d=0;d<=u+.1;d+=60)for(let p of[-1,1])s(f.x0+d,.45,p*23.5,d<600||d>u-600?o:a,1.1);for(let d=15;d<u;d+=15)s(f.x0+d,Ws.runway+.05,0,a,.6);for(let d=-22;d<=22;d+=3)s(f.x0-1.5,.35,d,l,.9),s(f.x1+1.5,.35,d,l,.9),s(f.x0-3,.35,d,c,.7),s(f.x1+3,.35,d,c,.7);for(let[d,p]of[[f.x0,-1],[f.x1,1]])for(let v=1;v<=30;v++){let g=d+p*v*30,m=1+v*.08;for(let E=-2;E<=2;E++)s(g,m,E*1.05,a,1.2);if(s(g,m+.6,0,[9,9,10],2.2,0,30-v),v===10)for(let E=-15;E<=15;E+=1.5)Math.abs(E)>3&&s(g,m,E,a,1.2)}for(let[d,p]of[[f.x0+400,-1],[f.x1-400,1]])[3.5,3.17,2.83,2.5].forEach((v,g)=>s(d,.9,p*(37.5+g*9),a,1.6,v));for(let d=-1581.5;d<=1581.5;d+=45)for(let p of[-1,1])Im.some(v=>Math.abs(v-d)<14)||Hx.some(v=>Math.abs(v-d)<14)||s(d,.35,Jr+p*12.3,h,.8);for(let d of Im)for(let p=Jr+20;p<-oh-4;p+=30)for(let v of[-1,1])s(d+v*12.3,.35,p,h,.8);for(let d of Dm)s(d,28,In.z0+8,[6,4.6,3],6);s(-200,76,-640,c,2.5),zi.lights=Xf("airfield-lights",{pos:r,col:t,size:e,papi:n,seq:i})}function kx(){return Tw(),Rw(),Cw(),zi}zi.hit=(r,t,e)=>{for(let n of zi.boxes)if(t<n.h+.5&&Math.abs(r-n.x)<n.w/2+1&&Math.abs(e-n.z)<n.d/2+1)return!0;return!1};var $f=null;function Gx(){if($f)return $f;let r=Ki(512,`vec4 bake(vec2 uv){
    float e = 1. / 512.;
    float h0 = fbmP(uv * 8., 8., 5), hx = fbmP((uv + vec2(e, 0.)) * 8., 8., 5), hy = fbmP((uv + vec2(0., e)) * 8., 8., 5);
    vec3 n = normalize(vec3(-(hx - h0) * 60., -(hy - h0) * 60., 1.));
    return vec4(n * .5 + .5, h0); }`);r.anisotropy=4;let t=new Ee({color:new ct(.012,.03,.036),roughness:.05,metalness:0,envMapIntensity:1});return t.name="water",$f=Ue(t,e=>{Object.assign(e.uniforms,{uWaves:{value:r},uTime:un.time}),e.vertexShader=e.vertexShader.replace("#include <common>",`#include <common>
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
}`).replace("#include <roughnessmap_fragment>","float roughnessFactor = mix(.035, .12, smoothstep(2000., 12000., length(vWW - cameraPosition)));")},"water"),$f}function Pw(){for(let r of ks){if(!r.shape)continue;let t=r.shape.length,e=16,n=[],i=[];n.push(0,0,0);for(let o=1;o<=e;o++)for(let l=0;l<t;l++){let c=o/e,[h,f]=r.shape[l];n.push((h-r.x)*c*1.02,0,(f-r.z)*c*1.02)}for(let o=0;o<t;o++)i.push(0,1+(o+1)%t,1+o);for(let o=1;o<e;o++)for(let l=0;l<t;l++){let c=1+(o-1)*t+l,h=1+(o-1)*t+(l+1)%t,f=c+t,u=h+t;i.push(c,h,f,h,u,f)}let s=new Dt;s.setAttribute("position",new ht(n,3)),s.setAttribute("normal",new ht(new Float32Array(n.length).map((o,l)=>l%3===1?1:0),3)),s.setIndex(i),s.computeBoundingSphere();let a=new ne(s,Gx());a.position.set(r.x,r.level+1,r.z),a.receiveShadow=!0,a.name="lake",xe.add(a)}}function Iw(){let r=Hn.path.map(([a,o])=>new I(a,0,o)),t=r.length-1,e=[],n=[];for(let a=0;a<=t;a++){let o=r[Math.max(0,a-1)],l=r[Math.min(t,a+1)],c=l.x-o.x,h=l.z-o.z,f=Math.hypot(c,h)||1,u=h/f,d=-c/f,p=we(r[a].x,r[a].z)+Hn.level;for(let v of[1,.5,0,-.5,-1]){let g=r[a].x+u*Hn.half*1.08*v,m=r[a].z+d*Hn.half*1.08*v;e.push(g,Math.max(p,we(g,m)+.12),m)}if(a>0)for(let v=0;v<4;v++){let g=(a-1)*5+v,m=a*5+v;n.push(g,g+1,m,g+1,m+1,m)}}let i=new Dt;i.setAttribute("position",new ht(e,3)),i.setAttribute("normal",new ht(new Float32Array(e.length).map((a,o)=>o%3===1?1:0),3)),i.setIndex(n),i.computeBoundingSphere();let s=new ne(i,Gx());s.receiveShadow=!0,s.name="river",xe.add(s)}function Vx(){Pw(),Iw()}var ji=480,Nm=9.5,Lw=2800,Dw=950,Nw=800;function Fm(r,t){let e=r.index?r.toNonIndexed():r,n=e.attributes.position,i=new Float32Array(n.count*3);for(let s=0;s<n.count;s++){let a=t(n.getX(s),n.getY(s),n.getZ(s));i[s*3]=a[0],i[s*3+1]=a[1],i[s*3+2]=a[2]}return e.setAttribute("color",new ae(i,3)),e.computeVertexNormals(),e}function Jf(r){let t=[],e=[],n=[];for(let s of r){let a=s.attributes.position,o=s.attributes.normal,l=s.attributes.color;for(let c=0;c<a.count;c++)t.push(a.getX(c),a.getY(c),a.getZ(c)),e.push(o.getX(c),o.getY(c),o.getZ(c)),n.push(l.getX(c),l.getY(c),l.getZ(c))}let i=new Dt;return i.setAttribute("position",new ht(t,3)),i.setAttribute("normal",new ht(e,3)),i.setAttribute("color",new ht(n,3)),i.computeBoundingSphere(),i}var Wx=()=>[.07,.055,.04];function Kf(r,t,e,n,i,s=.85){let a=new fr(r,i).scale(1,s,1).translate(t,e,n).toNonIndexed(),o=a.attributes.position,l=new Float32Array(o.count*3),c=new Float32Array(o.count*3);for(let h=0;h<o.count;h++){let f=o.getX(h)-t,u=(o.getY(h)-e)/s,d=o.getZ(h)-n,p=Math.hypot(f,u,d)||1;c[h*3]=f/p,c[h*3+1]=u/p,c[h*3+2]=d/p;let v=.55+.45*Math.min(1,Math.max(0,u/r*.5+.6));l[h*3]=.075*v,l[h*3+1]=.12*v,l[h*3+2]=.04*v}return a.setAttribute("color",new ae(l,3)),a.setAttribute("normal",new ae(c,3)),a}function jf(r,t,e,n,i){let s=new di(r,t,n,1,!0).translate(0,e,0);return Fm(s,(a,o)=>{let l=i*(.6+.4*Math.min(1,Math.max(0,(o-2)/14)));return[.03*l,.062*l,.034*l]})}var Um={broadHi:Jf([Fm(new pn(.16,.26,3.6,5,1,!0).translate(0,1.8,0),Wx),Kf(2.7,0,6.2,0,1),Kf(2,1.2,5,.7,0),Kf(1.9,-1,5.3,-.8,0)]),broadLo:Jf([Kf(2.9,0,5.8,0,0,.95)]),conHi:Jf([Fm(new pn(.12,.24,4,5,1,!0).translate(0,2,0),Wx),jf(2.7,7,5.4,7,1),jf(2.1,5.6,8.6,7,1.05),jf(1.3,4.4,11.6,6,1.1)]),conLo:Jf([jf(2.6,12.5,7.2,5,1)])},Fw=Ue(new Ee({vertexColors:!0,roughness:.9,metalness:0,envMapIntensity:.6}),null,"vc"),Xx=[[1,1,1],[1.15,1.1,.8],[.85,1,.9],[1.3,1.15,.75],[.9,.95,1.05],[1.05,.95,.7]].map(r=>new ct(...r)),lh=new Map,Uw=(r,t)=>r*1e5+t;function Ow(r,t){let e=r*ji,n=t*ji,i={broad:[],con:[]},s=Math.round(ji/Nm);for(let d=0;d<s;d++)for(let p=0;p<s;p++){let v=Math.imul(r,73856093)^Math.imul(t,19349663)^Math.imul(d*64+p+1,83492791),g=am(v),m=am(v+2654435769),E=e+(d+.15+g*.7)*Nm,x=n+(p+.15+m*.7)*Nm,_=yo(E,x),y=null,S=.8+g*.55;if(_.forest>.5)y=m<.28?"con":"broad";else{let w=vx(E,x);w>0&&m<w*.95?(y="con",S=.75+g*.6):(_.surf===Me.MEADOW&&g*m<.0035||_.surf!==Me.WATER&&_.surf!==Me.URBAN&&_.surf!==Me.AIRFIELD&&g*m<6e-4)&&(Mr(E,x,20)||(y=m<.08?"con":"broad",S=.9+g*.6))}y&&i[y].push(E,we(E,x)-.3,x,m*6.283,S,g*977%1)}let a={},o=new Gt,l=new Ve,c=new Tn,h=new I,f=new I,u=new ct;for(let d of["broad","con"]){let p=i[d],v=p.length/6;if(!v){a[d]=null;continue}let g=new Ai(Um[d+"Lo"],Fw,v);for(let m=0;m<v;m++){let E=m*6,x=p[E+4];g.setMatrixAt(m,o.compose(h.set(p[E],p[E+1],p[E+2]),l.setFromEuler(c.set(0,p[E+3],0)),f.set(x,x*(.9+p[E+5]*.3),x)));let _=Xx[Math.floor(p[E+5]*Xx.length)];g.setColorAt(m,u.copy(_).multiplyScalar(.9+p[E+5]*7.3%1*.2))}g.computeBoundingSphere(),g.matrixAutoUpdate=!1,g.name="trees",g.receiveShadow=!0,xe.add(g),a[d]=g}return a}var Om={tiles:0,trees:0};function Bm(r,t=2){let e=Ce.detail[Ce.level],n=Lw*e,i=Math.floor(r.x/ji),s=Math.floor(r.z/ji),a=Math.ceil(n/ji)+1;Math.max(0,r.y-we(r.x,r.z))>3500&&(t=Math.min(t,1));let l=[];for(let f=i-a;f<=i+a;f++)for(let u=s-a;u<=s+a;u++){let d=Math.hypot(Math.max(0,Math.abs(r.x-(f+.5)*ji)-ji/2),Math.max(0,Math.abs(r.z-(u+.5)*ji)-ji/2));d<n+400&&l.push([d,f,u])}l.sort((f,u)=>f[0]-u[0]);let c=0,h=new Set;for(let[f,u,d]of l){let p=Uw(u,d);h.add(p);let v=lh.get(p);if(!v){if(f>n||c>=t&&t>=0)continue;v=Ow(u,d),lh.set(p,v),c++}let g=f<Dw*e,m=f<Nw*e;for(let E of["broad","con"]){let x=v[E];if(!x)continue;let _=g?Um[E+"Hi"]:Um[E+"Lo"];x.geometry!==_&&(x.geometry=_),x.castShadow=m}}for(let[f,u]of lh)if(!h.has(f)){for(let d of["broad","con"])u[d]&&(xe.remove(u[d]),u[d].dispose());lh.delete(f)}return Om.tiles=lh.size,c}var zm=new ze("silos",new pn(.5,.5,1,24).translate(0,.5,0),Ue(new Ee({color:16777215,roughness:.4,metalness:.55})),{cell:2e3,dist:9e3}),qx=new ze("silo caps",new di(.5,1,24,1,!0).translate(0,.5,0),zm.mat,{cell:2e3,dist:9e3}),Sr={houses:0,farms:0,boxes:[]};function Yx(){let r=new zn(5150),t=(c,h,f)=>new ct(c,h,f),e=[t(1,1,1),t(1,.96,.86),t(.98,.94,.74),t(.86,.87,.88),t(.92,.86,.76),t(.8,.76,.7),t(1,.9,.8)],n=[t(.44,.18,.11),t(.13,.13,.14),t(.26,.17,.12),t(.36,.15,.1),t(.32,.29,.25),t(.5,.22,.12)],i=[t(.55,.12,.08),t(.42,.1,.07),t(.7,.7,.68),t(.35,.3,.26),t(.5,.52,.5)],s=[15264492,12172737,1842979,9051416,2375283,12890746].map(c=>new ct(c)),a=(c,h)=>{let f=bo.uWall.value[ve[c].i];return t(f.x*h.r,f.y*h.g,f.z*h.b)},o=(c,h,f,u,d,p)=>{let v=[we(c,h),we(c+u/2,h+u/2),we(c-u/2,h-u/2),we(c+u/2,h-u/2),we(c-u/2,h+u/2)],g=Math.min(...v)-.3,m=Math.max(...v)-g,E=ve[p.fac||"house_siding"],x=ve[p.gf||"gf_house_side"],_=ve[p.frontL||"gf_house"],y=p.gH??3.1,S=y+(p.floors||0)*E.storey,w=p.tint||r.pick(e),b=D=>D/Math.max(1,Math.round(D/(E.tileW/4)));me.small.add(c,g,h,f,u,S+m,d,w,{aFac:[E.i,x.i,y+m,ve.roof_dark.i],aFac2:[0,r.int(0,977),b(u),b(d)],aFac3:[p.front??1,_.i]});let T=d/2*Math.tan((p.pitch||r.range(30,42))*an),P=p.over??.45;return(p.hip?me.hip:me.gable).add(c,g+S+m,h,f,u+2*P,T,d+2*P,p.roof||r.pick(n),{aRf:[P,0,0,0],aWall:(p.wallC||a(E.name,w)).toArray()}),Sr.boxes.push({x:c,z:h,r:Math.max(u,d)/2,h:g+m+S+T}),g+m+S+T},l=(c,h,f)=>[c.x+Math.cos(c.ang)*h-Math.sin(c.ang)*f,c.z+Math.sin(c.ang)*h+Math.cos(c.ang)*f];for(let c of oe.villages){let h=c.len,f=c.side,u=-c.ang;{let[p,v]=l(c,18,24),g=o(p,v,u,28,13,{fac:"office_stone",gf:"office_stone",frontL:"office_stone",gH:0,floors:2,tint:t(.95,.92,.86),roof:t(.2,.2,.22),pitch:48,over:.3}),[m,E]=l(c,4,24),x=we(m,E);me.small.add(m,x,E,u,6.5,22,6.5,t(.95,.92,.86),{aFac:[ve.office_stone.i,ve.office_stone.i,0,ve.roof_dark.i],aFac2:[.6,1,3,3],aFac3:[0,ve.office_stone.i]}),me.mast.add(m,x+22,E,0,3.2,12,3.2,t(.35,.38,.36))}let d=[];for(let p=-h/2+14;p<h/2-10;p+=r.range(22,30))for(let v of[-1,1])(Math.abs(p-18)>26||v<0)&&d.push([p,v*r.range(14,19),v>0?Math.PI:0]);for(let p=-f+14;p<f-10;p+=r.range(24,32))if(Math.abs(p)>20)for(let v of[-1,1])d.push([v*r.range(13,18),p,v>0?-Math.PI/2:Math.PI/2,!0]);for(let[p,v,g,m]of d){if(r.chance(.12))continue;let[E,x]=l(c,p,v);if(Mr(E,x,0))continue;let _=r.range(9,13),y=r.range(7.5,10);if(o(E,x,u+(m?0:g)+(m?g:0),_,y,{floors:r.chance(.45)?1:0,hip:r.chance(.25)}),Sr.houses++,r.chance(.5)){let[S,w]=l(c,p+r.range(-8,8),v*.62);Oi.car.add(S,we(S,w)+.05,w,u+r.range(-.2,.2),1,1,1,r.pick(s))}for(let S=0;S<r.int(1,3);S++){let[w,b]=l(c,p+r.range(-12,12),v*r.range(1.5,2.3));Bi(w,we(w,b),b,r.range(.8,1.3),r)}}}for(let c=0;c<900&&Sr.farms<170;c++){let h=r.range(0,si),f=Math.sqrt(r.f())*25500,u=qe.cx+Math.cos(h)*f,d=qe.cz+Math.sin(h)*f,p=yo(u,d);if(p.forest>.3||p.surf===Me.WATER||p.surf===Me.URBAN||p.surf===Me.AIRFIELD||Mr(u,d,150)||oe.villages.some(b=>Math.hypot(b.x-u,b.z-d)<b.r+400))continue;let v=p.angle+(r.chance(.5)?0:Math.PI/2),g=Math.cos(-v),m=Math.sin(-v),E=(b,T)=>[u+g*b-m*T,d+m*b+g*T];o(...E(-18,-12),v,12,9,{floors:1});let x=r.pick(i),_=r.range(30,60),y=r.range(14,24),[S,w]=E(12,6);if(o(S,w,v,_,y,{fac:"ind_metal",gf:"ind_metal",frontL:"gf_dock",gH:r.range(5,7),floors:0,tint:x,wallC:x.clone().multiplyScalar(.55),roof:r.pick([t(.3,.3,.32),t(.45,.2,.12),t(.55,.55,.57)]),pitch:r.range(18,26),over:.6}),r.chance(.55)){let[b,T]=E(-2,22),P=we(b,T),D=r.range(12,20),U=r.range(5,7);zm.add(b,P,T,0,U,D,U,t(.85,.86,.86)),qx.add(b,P+D,T,0,U,2.2,U,t(.6,.62,.62)),r.chance(.5)&&(zm.add(b+U+1,P,T,0,U,D,U,t(.85,.86,.86)),qx.add(b+U+1,P+D,T,0,U,2.2,U,t(.6,.62,.62)))}for(let b=0;b<r.int(3,8);b++){let[T,P]=E(r.range(-40,40),r.chance(.5)?-32:32);Bi(T,we(T,P),P,r.range(.9,1.4),r)}Sr.farms++}return Sr}Sr.hit=(r,t,e)=>{for(let n of Sr.boxes)if(t<n.h&&Math.hypot(r-n.x,e-n.z)<n.r+1)return!0;return!1};var Bw=()=>new Promise(r=>requestAnimationFrame(()=>r()));async function _i(r,t,e){return Kc("loadstep").textContent=r,Kc("loadbar").style.width=(t*100).toFixed(0)+"%",await Bw(),e()}var ch={mode:"boot",freeCam:{x:0,y:400,z:2e3,yaw:0,pitch:-.2}};async function zw(){jc(!0),await _i("terrain heights",.1,()=>_x()),await _i("land cover and roads",.25,()=>cx(bx)),await _i("ground",.4,()=>Sx()),await _i("water",.45,()=>Vx()),await _i("roads",.5,()=>Ex()),await _i("city",.6,()=>zx()),await _i("airport",.62,()=>kx()),await _i("villages and farms",.64,()=>Yx()),await _i("traffic",.65,()=>{ch.traffic=wx(Oe.streets)}),await _i("instancing",.68,()=>Nx()),await _i("sky",.7,()=>_m(!0)),await _i("ready",1,()=>{}),Kc("loading").remove(),ch.mode="free",requestAnimationFrame($x)}var Zx=performance.now();function $x(r){let t=r-Zx,e=Math.min(t/1e3,.05);if(Zx=r,ch.mode==="free"){let n=ch.freeCam;Pn.position.set(n.x,Math.max(n.y,we(n.x,n.z)+2),n.z),Pn.rotation.set(n.pitch,n.yaw,0)}Pn.updateMatrixWorld(),wm(Pn.position),Fx(Pn.position),Bm(Pn.position),Ax(Pn,ue),ox(e),Oe.night(Kt.night),J_(),$_(t,e),requestAnimationFrame($x)}window.SIM={THREE:yn,renderer:ue,scene:xe,camera:Pn,quality:Ce,env:Kt,state:ch,updateSky:_m,updateTerrain:wm,heightAt:we,csm:vr,resize:jc,envScene:rh,debugEnvRT:ax,city:Oe,airport:zi,countryside:Sr,batchStats:Yf,forestStats:Om,updateForest:Bm,LAND:oe,landClass:yo};zw().catch(r=>{console.error(r),Kc("loaderr").textContent=String(r&&r.stack||r)});})();
