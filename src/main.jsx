import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Login, Register } from './Auth';
import './style.css';

function Account() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [failed, setFailed] = useState(false);
  function logout() {
    localStorage.removeItem('token');
    navigate('/login', { replace: true });
  }
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return logout();
    // Display only data verified by the API, even on a page refresh.
    const controller = new AbortController();
    axios.get('/api/auth/me', {
      signal: controller.signal,
      headers: { Authorization: 'Bearer ' + token }
    }).then(({ data }) => setUser(data)).catch(error => {
      if (error.response?.status === 401) logout();
      else if (!axios.isCancel(error)) setFailed(true);
    });
    return () => controller.abort();
  }, []);
  if (failed) return <p role="alert">Unable to load your profile. <a href="/account">Retry</a></p>;
  if (!user) return <p>Checking your session…</p>;
  return <>
    <h1>Hello, {user.name}</h1>
    <p>Signed in as {user.email}</p>
    <button className="action" onClick={logout}>Sign out</button>
  </>;
}

function App() {
  return <main>
    <aside>
      <div className="brand"><i aria-hidden="true" />Orbit</div>
      <div className="sky" aria-hidden="true">
        <div className="planet" /><div className="ring" /><div className="moon" />
      </div>
      <div className="caption">01 &nbsp; / &nbsp; THE ORBIT SERIES</div>
    </aside>
    <section><div className="panel">
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/account" element={<Account />} />
        <Route path="*" element={<Navigate to={localStorage.getItem('token') ? '/account' : '/login'} replace />} />
      </Routes>
    </div></section>
  </main>;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
