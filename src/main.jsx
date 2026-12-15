import { createRoot } from "react-dom/client";
import "./styles.js";
import App from "./App.jsx";
import { Provider } from "react-redux";
import { store } from "./redux/store.js";
import { initAutoCapitalize } from "./utilits/autoCapitalize.js";
import { initSelectArrow } from "./utilits/selectArrow.js";

// Site-wide: capitalizes the first letter of every word as the user types.
initAutoCapitalize();

// Site-wide: every dropdown gets a clear, properly spaced arrow.
initSelectArrow();

createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <App />
  </Provider>
);
