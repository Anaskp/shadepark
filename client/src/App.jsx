import { useEffect } from "react";
import MapView from "./molecules/MapView";
import { pingHealth } from "./services/buildingsService";

const App = () => {
  // Wake backend from cold start (e.g. Render) so the first user action doesn’t wait for spin-up.
  useEffect(() => {
    pingHealth();
  }, []);

  return (
    <MapView />
  );
};

export default App;
