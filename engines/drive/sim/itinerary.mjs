// Signed route instructions in travel order. Both the street streamer
// and the cockpit follow this itinerary. No distances or motion commands
// are supplied to the driving policy.
const exits=[1,-1,0,-1,1,0,1,-1,-1,1]

export function cruiseRoute(mirror=1){
  return index=>exits[index%exits.length]*mirror||0
}
