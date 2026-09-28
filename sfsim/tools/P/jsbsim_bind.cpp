// Thin C ABI over JSBSim for the SF Flight WebAssembly build (agent P).
//
// Design goals: few, cheap calls per 120 Hz step. Properties are accessed through integer handles
// (cached SGPropertyNode pointers). The ground under every contact point comes from JavaScript
// (engine.world.getGround) through a custom FGGroundCallback that calls Module.onGround via EM_JS.
//
// Build: tools/P/build-jsbsim.sh  ->  fdm/jsbsim.wasm + src/aircraft/fdm/jsbsim.mjs
// JSBSim is LGPL-2.1 (https://github.com/JSBSim-Team/jsbsim).
#include <emscripten.h>
#include <cmath>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

#include "FGFDMExec.h"
#include "initialization/FGInitialCondition.h"
#include "initialization/FGTrim.h"
#include "input_output/FGGroundCallback.h"
#include "input_output/FGLog.h"
#include "input_output/FGPropertyManager.h"
#include "math/FGColumnVector3.h"
#include "math/FGLocation.h"
#include "math/FGMatrix33.h"
#include "models/FGAuxiliary.h"
#include "models/FGGroundReactions.h"
#include "models/FGInertial.h"
#include "models/FGLGear.h"
#include "models/FGPropagate.h"
#include "models/FGMassBalance.h"
#include "models/FGAircraft.h"

using namespace JSBSim;

// ---------------------------------------------------------------------------------------------
// JavaScript hooks
// ---------------------------------------------------------------------------------------------
// Module.onGround(inst, latDeg, lonDeg, altM, heapF64, outIndex) must write
//   out[0] ground height (m MSL), out[1..3] unit normal in the world frame (x east, y up, z south),
//   out[4] static friction factor, out[5] rolling friction factor, out[6] bumpiness (0..1),
//   out[7] solid (1|0), out[8] local x (m), out[9] local z (m)
EM_JS(void, js_ground, (int inst, double lat, double lon, double alt, double* out), {
  var f = Module["onGround"];
  if (f) { f(inst, lat, lon, alt, HEAPF64, out >> 3); return; }
  var i = out >> 3; HEAPF64[i] = 0; HEAPF64[i + 1] = 0; HEAPF64[i + 2] = 1; HEAPF64[i + 3] = 0;
  HEAPF64[i + 4] = 1; HEAPF64[i + 5] = 1; HEAPF64[i + 6] = 0; HEAPF64[i + 7] = 1; HEAPF64[i + 8] = 0; HEAPF64[i + 9] = 0;
});
EM_JS(void, js_log, (int level, const char* msg), {
  var f = Module["onLog"]; var s = UTF8ToString(msg);
  if (f) f(level, s); else if (level >= 3) console.warn("[jsbsim]", s);
});

static const double FT = 0.3048;
static const double D2R = M_PI / 180.0;

// ---------------------------------------------------------------------------------------------
// Logger: forwards whole records (level >= threshold) to JavaScript.
// ---------------------------------------------------------------------------------------------
class JSLogger : public FGLogger {
public:
  int threshold = (int)LogLevel::WARN;
  void SetLevel(LogLevel level) override { log_level = level; buf.clear(); }
  void FileLocation(const std::string& filename, int line) override {
    if ((int)log_level >= threshold) { buf += filename; buf += ":"; buf += std::to_string(line); buf += ": "; }
  }
  void Message(const std::string& message) override { if ((int)log_level >= threshold) buf += message; }
  void Flush(void) override {
    if (!buf.empty() && (int)log_level >= threshold) js_log((int)log_level, buf.c_str());
    buf.clear();
  }
private:
  std::string buf;
};
static std::shared_ptr<JSLogger> g_logger;

// ---------------------------------------------------------------------------------------------
// Ground callback
// ---------------------------------------------------------------------------------------------
struct Instance;
class JSGroundCallback : public FGGroundCallback {
public:
  JSGroundCallback(Instance* in, double a, double b) : inst(in), a(a), b(b) {}
  double GetAGLevel(double t, const FGLocation& loc, FGLocation& contact, FGColumnVector3& normal,
                    FGColumnVector3& vel, FGColumnVector3& angularVel) const override;
  void SetEllipse(double semimajor, double semiminor) override { a = semimajor; b = semiminor; }
  void SetTerrainElevation(double h) override { fallbackElevFt = h; }
  Instance* inst;
  double a, b;
  double fallbackElevFt = 0.0;
  mutable int calls = 0;
  // Per-frame cache: many FDMs read position/h-agl-ft (a tied getter that queries the ground at the CG)
  // dozens or thousands of times per frame. Identical ECEF queries within one sim time hit this cache.
  struct Entry { double x, y, z, t; double agl; FGLocation contact; FGColumnVector3 normal; double surf[5]; };
  mutable Entry cache[8];
  mutable int cacheN = 0, cacheNext = 0;
  mutable double cacheTime = -1.0;
};

struct Instance {
  int id = -1;
  std::unique_ptr<FGFDMExec> fdm;
  std::vector<SGPropertyNode_ptr> handles;
  std::vector<std::string> handleNames;
  JSGroundCallback* ground = nullptr;   // owned by FGInertial
  std::shared_ptr<FGGroundReactions> gr;
  std::vector<std::string> missing;
  double out[16];
};

static std::vector<Instance*> g_inst;
static std::string g_error;
static std::string g_text;

static Instance* get(int id) { return (id >= 0 && id < (int)g_inst.size()) ? g_inst[id] : nullptr; }

double JSGroundCallback::GetAGLevel(double t, const FGLocation& loc, FGLocation& contact, FGColumnVector3& normal,
                                    FGColumnVector3& vel, FGColumnVector3& angularVel) const {
  vel.InitMatrix();
  angularVel.InitMatrix();
  const double lx = loc(1), ly = loc(2), lz = loc(3);
  if (t != cacheTime) { cacheTime = t; cacheN = 0; cacheNext = 0; }
  for (int k = 0; k < cacheN; k++) {
    const Entry& e = cache[k];
    if (e.x == lx && e.y == ly && e.z == lz) {
      contact = e.contact; normal = e.normal;
      if (inst->gr) {
        FGGroundReactions* g = inst->gr.get();
        g->SetStaticFFactor(e.surf[0]); g->SetRollingFFactor(e.surf[1]); g->SetBumpiness(e.surf[2]); g->SetSolid(e.surf[3] > 0.5);
      }
      return e.agl;
    }
  }
  calls++;
  FGLocation l = loc;
  l.SetEllipse(a, b);
  const double lat = l.GetGeodLatitudeRad(), lon = l.GetLongitude(), altFt = l.GetGeodAltitude();
  double* o = inst->out;
  o[0] = fallbackElevFt * FT; o[1] = 0; o[2] = 1; o[3] = 0; o[4] = 1; o[5] = 1; o[6] = 0; o[7] = 1; o[8] = 0; o[9] = 0;
  js_ground(inst->id, lat / D2R, lon / D2R, altFt * FT, o);
  const double hFt = o[0] / FT;
  // world normal (x east, y up, z south) -> ECEF through the local ENU basis
  const double sl = sin(lat), cl = cos(lat), so = sin(lon), co = cos(lon);
  const double e = o[1], u = o[2], n = -o[3];
  FGColumnVector3 E(-so, co, 0.0), N(-sl * co, -sl * so, cl), U(cl * co, cl * so, sl);
  normal = E * e + N * n + U * u;
  const double m = normal.Magnitude();
  if (m > 1e-9) normal /= m; else normal = U;
  contact.SetEllipse(a, b);
  contact.SetPositionGeodetic(lon, lat, hFt);
  if (inst->gr) {
    FGGroundReactions* g = inst->gr.get();
    g->SetStaticFFactor(o[4]);
    g->SetRollingFFactor(o[5]);
    g->SetBumpiness(o[6]);
    g->SetSolid(o[7] > 0.5);
    double pt[3] = { o[8], o[9], o[0] };
    g->SetPosition(pt);
  }
  Entry& ce = cache[cacheNext];
  ce.x = lx; ce.y = ly; ce.z = lz; ce.agl = altFt - hFt; ce.contact = contact; ce.normal = normal;
  ce.surf[0] = o[4]; ce.surf[1] = o[5]; ce.surf[2] = o[6]; ce.surf[3] = o[7];
  cacheNext = (cacheNext + 1) & 7;
  if (cacheN < 8) cacheN++;
  return altFt - hFt;
}

/** "…The property X does not exist…" -> "X" (else ""). */
static std::string missing_property(const std::string& msg) {
  const std::string a = "The property ", b = " does not exist";
  size_t i = msg.find(a);
  if (i == std::string::npos) return "";
  i += a.size();
  size_t j = msg.find(b, i);
  if (j == std::string::npos) return "";
  return msg.substr(i, j - i);
}

// ---------------------------------------------------------------------------------------------
// Exported API
// ---------------------------------------------------------------------------------------------
#define TRY_BEGIN try {
#define TRY_END(ret)                                                                     \
  } catch (const std::exception& e) { g_error = e.what(); return ret; }                 \
  catch (...) { g_error = "unknown exception"; return ret; }

extern "C" {

EMSCRIPTEN_KEEPALIVE const char* jsb_version() {
  static std::string v;
  v = JSBSim::FGJSBBase::GetVersion();
  return v.c_str();
}

EMSCRIPTEN_KEEPALIVE const char* jsb_error() { return g_error.c_str(); }

/** Log threshold: 0 bulk, 1 debug, 2 info, 3 warn (default), 4 error, 5 fatal. */
EMSCRIPTEN_KEEPALIVE void jsb_log_level(int level) {
  if (!g_logger) { g_logger = std::make_shared<JSLogger>(); SetLogger(g_logger); }
  g_logger->threshold = level;
}

EMSCRIPTEN_KEEPALIVE int jsb_create() {
  TRY_BEGIN
  if (!g_logger) { g_logger = std::make_shared<JSLogger>(); SetLogger(g_logger); }
  Instance* in = new Instance();
  in->fdm = std::make_unique<FGFDMExec>();
  in->fdm->SetDebugLevel(0);
  int id = -1;
  for (int i = 0; i < (int)g_inst.size(); i++) if (!g_inst[i]) { id = i; break; }
  if (id < 0) { id = (int)g_inst.size(); g_inst.push_back(nullptr); }
  in->id = id;
  g_inst[id] = in;
  auto inertial = in->fdm->GetInertial();
  in->ground = new JSGroundCallback(in, inertial->GetSemimajor(), inertial->GetSemiminor());
  inertial->SetGroundCallback(in->ground);
  in->gr = in->fdm->GetGroundReactions();
  return id;
  TRY_END(-1)
}

EMSCRIPTEN_KEEPALIVE void jsb_destroy(int id) {
  Instance* in = get(id);
  if (!in) return;
  g_inst[id] = nullptr;
  in->handles.clear();
  in->handleNames.clear();
  in->gr.reset();
  // FGFDMExec::~FGFDMExec() calls Unbind(), which evaluates tied getters; a function reading a property
  // that was never created throws there -> std::terminate. Unbind here first, creating what is missing.
  bool clean = false;
  for (int k = 0; k < 4000 && !clean; k++) {
    try { in->fdm->Unbind(); clean = true; }
    catch (const std::exception& e) {
      const std::string p = missing_property(e.what());
      if (p.empty()) break;
      try { in->fdm->GetPropertyManager()->GetNode(p, true); } catch (...) { break; }
    } catch (...) { break; }
  }
  if (clean) { try { in->fdm.reset(); } catch (...) {} }
  else in->fdm.release();  // leak rather than abort
  delete in;
}

/** root: MEMFS dir holding aircraft/ engine/ systems/; model: aircraft name (aircraft/<model>/<model>.xml). */
EMSCRIPTEN_KEEPALIVE int jsb_load(int id, const char* root, const char* model) {
  Instance* in = get(id);
  if (!in) { g_error = "bad instance"; return 0; }
  TRY_BEGIN
  FGFDMExec* f = in->fdm.get();
  f->SetRootDir(SGPath(root));
  f->SetAircraftPath(SGPath("aircraft"));
  f->SetEnginePath(SGPath("engine"));
  f->SetSystemsPath(SGPath("systems"));
  bool ok = f->LoadModel(std::string(model));
  if (!ok) { g_error = std::string("LoadModel failed for ") + model; return 0; }
  // the model loader may re-create models: re-attach the ground callback pointers
  in->gr = f->GetGroundReactions();
  return 1;
  TRY_END(0)
}

EMSCRIPTEN_KEEPALIVE void jsb_set_dt(int id, double dt) { if (Instance* in = get(id)) in->fdm->Setdt(dt); }

/** Property handle (cached node). Absolute paths ("/controls/...") address the tree root. -1 if missing. */
EMSCRIPTEN_KEEPALIVE int jsb_handle(int id, const char* path, int create) {
  Instance* in = get(id);
  if (!in) return -1;
  TRY_BEGIN
  std::string p(path);
  for (int i = 0; i < (int)in->handleNames.size(); i++) if (in->handleNames[i] == p) {
    if (in->handles[i]) return i;
    SGPropertyNode* n = in->fdm->GetPropertyManager()->GetNode(p, create != 0);
    if (!n) return -1;
    in->handles[i] = n;
    return i;
  }
  SGPropertyNode* n = in->fdm->GetPropertyManager()->GetNode(p, create != 0);
  if (!n) return -1;
  in->handles.push_back(n);
  in->handleNames.push_back(p);
  return (int)in->handles.size() - 1;
  TRY_END(-1)
}

EMSCRIPTEN_KEEPALIVE double jsb_get(int id, int h) {
  Instance* in = get(id);
  if (!in || h < 0 || h >= (int)in->handles.size() || !in->handles[h]) return NAN;
  return in->handles[h]->getDoubleValue();
}

EMSCRIPTEN_KEEPALIVE void jsb_set(int id, int h, double v) {
  Instance* in = get(id);
  if (!in || h < 0 || h >= (int)in->handles.size() || !in->handles[h]) return;
  in->handles[h]->setDoubleValue(v);
}

/** Batch read: out[i] = value of handles[hs[i]]. */
EMSCRIPTEN_KEEPALIVE void jsb_get_many(int id, const int* hs, int n, double* out) {
  Instance* in = get(id);
  if (!in) return;
  const int nh = (int)in->handles.size();
  for (int i = 0; i < n; i++) {
    const int h = hs[i];
    out[i] = (h >= 0 && h < nh && in->handles[h]) ? in->handles[h]->getDoubleValue() : NAN;
  }
}

/** Run n frames. Returns frames run, or -1 on exception (message in jsb_error). */
EMSCRIPTEN_KEEPALIVE int jsb_run(int id, int n) {
  Instance* in = get(id);
  if (!in) return -1;
  int k = 0, fixes = 0;
  while (k < n) {
    try {
      if (!in->fdm->Run()) return k;
      k++;
    } catch (const std::exception& e) {
      // A property read by the model was never created (normally provided by FlightGear/Nasal):
      // create it (0), report it, and carry on with the next frame.
      const std::string p = missing_property(e.what());
      g_error = e.what();
      if (p.empty() || ++fixes > 64) return -1;
      in->fdm->GetPropertyManager()->GetNode(p, true);
      in->missing.push_back(p);
      std::string m = "created missing property " + p;
      js_log(3, m.c_str());
      k++;
    } catch (...) { g_error = "unknown exception"; return -1; }
  }
  return k;
}

/** Like RunIC, creating missing properties (see jsb_run). */
EMSCRIPTEN_KEEPALIVE int jsb_run_ic(int id) {
  Instance* in = get(id);
  if (!in) return 0;
  // RunIC() suspends integration (dt = 0) and only resumes it at the end: restore dt if it throws.
  const double dt = in->fdm->GetDeltaT() > 0 ? in->fdm->GetDeltaT() : 1.0 / 120.0;
  for (int fixes = 0; fixes < 256; fixes++) {
    try {
      const bool ok = in->fdm->RunIC();
      in->fdm->Setdt(dt);
      return ok ? 1 : 0;
    } catch (const std::exception& e) {
      in->fdm->Setdt(dt);
      in->fdm->SetTrimStatus(false);
      const std::string p = missing_property(e.what());
      g_error = e.what();
      if (p.empty()) return 0;
      in->fdm->GetPropertyManager()->GetNode(p, true);
      in->missing.push_back(p);
      std::string m = "created missing property " + p;
      js_log(3, m.c_str());
    } catch (...) { in->fdm->Setdt(dt); g_error = "unknown exception"; return 0; }
  }
  return 0;
}

/** Newline-separated list of properties created by jsb_run/jsb_run_ic because they were missing. */
EMSCRIPTEN_KEEPALIVE const char* jsb_missing(int id) {
  Instance* in = get(id);
  g_text.clear();
  if (in) for (const auto& s : in->missing) { g_text += s; g_text += '\n'; }
  return g_text.c_str();
}

/** mode: 0 longitudinal, 1 full, 2 ground, 3 pullup, 5 turn. 1 = success. */
EMSCRIPTEN_KEEPALIVE int jsb_trim(int id, int mode) {
  Instance* in = get(id);
  if (!in) return 0;
  const double dt = in->fdm->GetDeltaT() > 0 ? in->fdm->GetDeltaT() : 1.0 / 120.0;
  try {
    in->fdm->DoTrim(mode);
    in->fdm->Setdt(dt);
    return 1;
  } catch (const std::exception& e) { g_error = e.what(); }
  catch (...) { g_error = "trim failed"; }
  // a failed or aborted trim can leave integration suspended / trim status set
  in->fdm->Setdt(dt);
  in->fdm->SetTrimStatus(false);
  return 0;
}

EMSCRIPTEN_KEEPALIVE int jsb_reset(int id, int mode) {
  Instance* in = get(id);
  if (!in) return 0;
  const double dt = in->fdm->GetDeltaT() > 0 ? in->fdm->GetDeltaT() : 1.0 / 120.0;
  for (int fixes = 0; fixes < 256; fixes++) {
    try {
      in->fdm->ResetToInitialConditions(mode);
      in->fdm->Setdt(dt);
      return 1;
    } catch (const std::exception& e) {
      in->fdm->Setdt(dt);
      in->fdm->SetTrimStatus(false);
      const std::string p = missing_property(e.what());
      g_error = e.what();
      if (p.empty()) return 0;
      in->fdm->GetPropertyManager()->GetNode(p, true);
      in->missing.push_back(p);
      std::string m = "created missing property " + p;
      js_log(3, m.c_str());
    } catch (...) { in->fdm->Setdt(dt); g_error = "unknown exception"; return 0; }
  }
  return 0;
}

EMSCRIPTEN_KEEPALIVE void jsb_hold_down(int id, int hold) { if (Instance* in = get(id)) in->fdm->SetHoldDown(hold != 0); }

EMSCRIPTEN_KEEPALIVE int jsb_ground_calls(int id) {
  Instance* in = get(id);
  if (!in) return 0;
  int c = in->ground->calls; in->ground->calls = 0; return c;
}

/**
 * Pose/state snapshot (32 doubles):
 *  0 VRP geodetic lat (deg)   1 VRP lon (deg)   2 VRP geodetic altitude (m)
 *  3..11 Tb2l (row-major; rows N,E,D; cols body x fwd, y right, z down)
 *  12 phi 13 theta 14 psi (rad)   15 vN 16 vE 17 vD (m/s, inertial rel. earth)
 *  18 p 19 q 20 r (rad/s, body)    21 CG lat (deg) 22 CG lon 23 CG alt (m)
 *  24 sim time (s)                 25 terrain elevation under CG (m, from last callback)
 *  26 u 27 v 28 w (body m/s rel. air... here: body velocity rel. earth)
 *  29 VRP body x 30 y 31 z (ft, VRP rel. CG in JSBSim body axes)
 */
EMSCRIPTEN_KEEPALIVE void jsb_state(int id, double* o) {
  Instance* in = get(id);
  if (!in) return;
  FGFDMExec* f = in->fdm.get();
  auto prop = f->GetPropagate();
  auto aux = f->GetAuxiliary();
  auto inertial = f->GetInertial();
  const double a = inertial->GetSemimajor(), b = inertial->GetSemiminor();
  FGLocation vrp = aux->GetLocationVRP();
  vrp.SetEllipse(a, b);
  o[0] = vrp.GetGeodLatitudeDeg();
  o[1] = vrp.GetLongitudeDeg();
  o[2] = vrp.GetGeodAltitude() * FT;
  const FGMatrix33& T = prop->GetTb2l();
  for (int r = 0; r < 3; r++) for (int c = 0; c < 3; c++) o[3 + r * 3 + c] = T(r + 1, c + 1);
  const FGColumnVector3& eul = prop->GetEuler();
  o[12] = eul(1); o[13] = eul(2); o[14] = eul(3);
  const FGColumnVector3& v = prop->GetVel();
  o[15] = v(1) * FT; o[16] = v(2) * FT; o[17] = v(3) * FT;
  const FGColumnVector3& w = prop->GetPQR();
  o[18] = w(1); o[19] = w(2); o[20] = w(3);
  FGLocation cg = prop->GetLocation();
  cg.SetEllipse(a, b);
  o[21] = cg.GetGeodLatitudeDeg();
  o[22] = cg.GetLongitudeDeg();
  o[23] = cg.GetGeodAltitude() * FT;
  o[24] = f->GetSimTime();
  o[25] = in->out[0];
  const FGColumnVector3& uvw = prop->GetUVW();
  o[26] = uvw(1) * FT; o[27] = uvw(2) * FT; o[28] = uvw(3) * FT;
  FGColumnVector3 vrpBody = f->GetMassBalance()->StructuralToBody(f->GetAircraft()->GetXYZvrp());
  o[29] = vrpBody(1); o[30] = vrpBody(2); o[31] = vrpBody(3);
}

/**
 * Gear/contact snapshot: returns the unit count n and fills out[n*12]:
 *  0 WOW  1 compression (ft)  2 compression speed (ft/s)  3 isBogey  4..6 structural location (in)
 *  7 gear pos (0 up .. 1 down)  8 steer angle (deg)  9 strut force (lbs)  10 wheel speed (ft/s)  11 retractable
 */
EMSCRIPTEN_KEEPALIVE int jsb_gear(int id, double* out, int maxUnits) {
  Instance* in = get(id);
  if (!in) return 0;
  auto gr = in->fdm->GetGroundReactions();
  const int n = gr->GetNumGearUnits();
  for (int i = 0; i < n && i < maxUnits; i++) {
    auto g = gr->GetGearUnit(i);
    double* o = out + i * 12;
    o[0] = g->GetWOW() ? 1 : 0;
    o[1] = g->GetCompLen();
    o[2] = g->GetCompVel();
    o[3] = g->IsBogey() ? 1 : 0;
    const FGColumnVector3& L = g->GetLocation();
    o[4] = L(1); o[5] = L(2); o[6] = L(3);
    o[7] = g->GetGearUnitPos();
    o[8] = g->GetSteerAngleDeg();
    o[9] = g->GetCompForce();
    o[10] = g->GetWheelVel(1);
    o[11] = g->GetRetractable() ? 1 : 0;
  }
  return n;
}

/** Newline-separated property catalog (built by LoadModel). */
EMSCRIPTEN_KEEPALIVE const char* jsb_catalog(int id) {
  Instance* in = get(id);
  g_text.clear();
  if (!in) return g_text.c_str();
  for (const auto& s : in->fdm->GetPropertyCatalog()) { g_text += s; g_text += '\n'; }
  return g_text.c_str();
}

/** VRP and CG in structural inches: out[0..2] VRP, out[3..5] CG. */
EMSCRIPTEN_KEEPALIVE void jsb_refpoints(int id, double* out) {
  Instance* in = get(id);
  if (!in) return;
  const FGColumnVector3& vrp = in->fdm->GetAircraft()->GetXYZvrp();
  const FGColumnVector3& cg = in->fdm->GetMassBalance()->GetXYZcg();
  out[0] = vrp(1); out[1] = vrp(2); out[2] = vrp(3);
  out[3] = cg(1); out[4] = cg(2); out[5] = cg(3);
}

}  // extern "C"

