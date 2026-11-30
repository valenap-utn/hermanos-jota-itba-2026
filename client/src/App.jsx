import {useEffect} from "react";
import {Route, Routes, useLocation} from "react-router-dom";
import "./App.css";

import Header from "./components/Header/Header";
import Footer from "./components/Footer/Footer";
import Home from "./vistas/Home/Home";
import ListaProductos from "./vistas/Productos/ListaProductos";
import DetalleProducto from "./vistas/DetalleProducto/DetalleProducto";
import Contacto from "./vistas/Contacto/Contacto";
import Carrito from "./vistas/Carrito/Carrito";
import ScrollToTop from "./components/ScrollToTop/ScrollToTop";
import CrearProducto from "./vistas/CrearProducto/CrearProducto";
import EditarProducto from "./vistas/EditarProducto/EditarProducto";
import ErrorBoundary from "./components/ErrorBoundary/ErrorBoundary";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute";
import Login from "./vistas/Login/Login";
import Registro from "./vistas/Registro/Registro";
import Perfil from "./vistas/Perfil/Perfil";
import MisPedidos from "./vistas/MisPedidos/MisPedidos";
import DetallePedido from "./vistas/MisPedidos/DetallePedido";
import AdminPedidos from "./vistas/AdminPedidos/AdminPedidos";
import {useAuth} from "./context/AuthContext";
import {useToast} from "./context/ToastContext";
import {ROLES} from "./constants/roles";

function App() {
    const location = useLocation();
    const {sesionExpirada, limpiarSesionExpirada} = useAuth();
    const {mostrarToast} = useToast();

    useEffect(() => {
        if (!sesionExpirada) return;

        mostrarToast(
            "Tu sesión expiró. Iniciá sesión nuevamente.",
            "error"
        );

        limpiarSesionExpirada();
    }, [sesionExpirada, mostrarToast, limpiarSesionExpirada]);

    return (
        <>
            <ScrollToTop/>
            <Header/>

            <ErrorBoundary resetKey={location.pathname}>
                <main id="main-content">
                    <Routes>
                        <Route
                            path="/"
                            element={<Home/>}
                        />

                        <Route
                            path="/productos"
                            element={<ListaProductos/>}
                        />

                        <Route
                            path="/productos/:id"
                            element={<DetalleProducto/>}
                        />

                        <Route
                            path="/contacto"
                            element={<Contacto/>}
                        />

                        <Route
                            path="/carrito"
                            element={<Carrito/>}
                        />

                        <Route
                            path="/login"
                            element={<Login/>}
                        />

                        <Route
                            path="/registro"
                            element={<Registro/>}
                        />

                        <Route element={<ProtectedRoute/>}>
                            <Route
                                path="/perfil"
                                element={<Perfil/>}
                            />

                            <Route
                                path="/mis-pedidos"
                                element={<MisPedidos/>}
                            />

                            <Route
                                path="/mis-pedidos/:id"
                                element={<DetallePedido/>}
                            />
                        </Route>

                        <Route element={<ProtectedRoute roles={[ROLES.ADMIN]}/>}>
                            <Route
                                path="/admin/pedidos"
                                element={<AdminPedidos/>}
                            />

                            <Route
                                path="/admin/crear-producto"
                                element={<CrearProducto/>}
                            />

                            <Route
                                path="/admin/editar-producto/:id"
                                element={<EditarProducto/>}
                            />
                        </Route>

                    </Routes>
                </main>
            </ErrorBoundary>

            <Footer/>
        </>
    );
}

export default App;
