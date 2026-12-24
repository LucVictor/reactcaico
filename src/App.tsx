import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { routes } from "./routes";
import AppLayout from "./components/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuthStore } from "./store/authStore";
import { ThemeEffects } from "./theme/ThemeEffects";

function App() {
  const checkToken = useAuthStore.getState().checkTokenValidity;

  useEffect(() => {
    checkToken();
  }, [checkToken]);

  return (
    <BrowserRouter>
      <ThemeEffects />
      <Routes>
        {routes.map(({ path, element, protected: isProtected, adminOnly }) => {
          const routeElement = isProtected ? (
            <ProtectedRoute adminOnly={adminOnly}>
              <AppLayout>{element}</AppLayout>
            </ProtectedRoute>
          ) : (
            element
          );

          return <Route key={path} path={path} element={routeElement} />;
        })}
      </Routes>
    </BrowserRouter>
  );
}

export default App;
