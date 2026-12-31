import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';

export function Register() {
  return <AuthForm key="register" register />;
}

export function Login() {
  return <AuthForm key="login" />;
}

function AuthForm({ register = false }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (register) {
        await axios.post('/api/auth/register', values);
        setCreated(true);
      } else {
        const { data } = await axios.post('/api/auth/login', values);
        localStorage.setItem('token', data.token);
        navigate('/account', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to complete this request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (created) return <div role="status">
    <h1>Account created</h1>
    <p>Sign in with your new email and password.</p>
    <Link className="action" to="/login">Sign in →</Link>
  </div>;

  return <>
    <h1>{register ? 'Create account' : 'Welcome back'}</h1>
    <p>{register ? 'Set up your Orbit profile.' : 'Sign in to your Orbit account.'}</p>
    <form onSubmit={submit}>
      {register && <label>Full name<input name="name" autoComplete="name" maxLength={100} required placeholder="Your name" /></label>}
      <label>Email address<input type="email" name="email" autoComplete="email" required placeholder="you@example.com" /></label>
      <label htmlFor="password">Password</label>
      <div className="password">
        <input id="password" name="password" type={visible ? 'text' : 'password'}
          required autoComplete={register ? 'new-password' : 'current-password'}
          placeholder={register ? 'Create a password' : 'Enter your password'} />
        <button type="button" onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
      </div>
      {register && <small>At least 15 characters, up to 72 UTF-8 bytes.</small>}
      {error && <div role="alert">{error}</div>}
      <button className="action" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account →' : 'Sign in →'}</button>
    </form>
    <footer>{register ? 'Already have an account?' : 'New to Orbit?'}{' '}
      <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create account'}</Link>
    </footer>
  </>;
}
