// Aircraft registry shared by the flight model (src/aircraft/fdm, JSBSim WebAssembly) and the
// visual models (src/aircraft/models, converted FlightGear models). Both agents fill in details
// in their own files; ids/names here are the contract.
//
// BODY FRAME used by everything outside the FDM (poses, models, cameras, eye points):
//   origin = the model origin of the converted FlightGear model (agent M documents where it is
//   relative to the JSBSim CG and provides the offset), +X right wing, +Y up, -Z forward.
export const AIRCRAFT = [
  { id: 'c172p', name: 'Cessna 172P Skyhawk', short: 'C172', jsbsim: 'c172p', model: 'c172p', category: 'piston' },
  { id: 'a320',  name: 'Airbus A320',         short: 'A320', jsbsim: 'A320',  model: 'a320',  category: 'jet' },
  { id: 'f16',   name: 'F-16 Fighting Falcon', short: 'F-16', jsbsim: 'f16',   model: 'f16',   category: 'fighter' },
];
export const AIRCRAFT_BY_ID = Object.fromEntries(AIRCRAFT.map((a) => [a.id, a]));
