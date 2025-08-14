import React, { useState, useEffect } from 'react';
import { authService } from '../services/supabaseService';
import { useNavigate } from 'react-router-dom';

const LoginPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is already logged in
    const checkUser = async () => {
      const user = await authService.getCurrentUser();
      if (user) {
        navigate('/');
      }
    };
    checkUser();
    
    // Restore remember me preference from localStorage
    const savedRememberMe = localStorage.getItem('tradingJournal_rememberMe');
    if (savedRememberMe === 'true') {
      setRememberMe(true);
    }
  }, [navigate]);

  // Save remember me preference to localStorage when it changes
  useEffect(() => {
    localStorage.setItem('tradingJournal_rememberMe', rememberMe.toString());
  }, [rememberMe]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      if (isLogin) {
        // Login
        const { data, error } = await authService.signIn(email, password, rememberMe);
        if (error) throw error;
        
        const successMessage = rememberMe 
          ? 'Login successful! You will stay logged in for 30 days. Redirecting...'
          : 'Login successful! Redirecting...';
        
        setMessage(successMessage);
        setTimeout(() => navigate('/'), 1000);
      } else {
        // Sign up
        const { data, error } = await authService.signUp(email, password);
        if (error) throw error;
        
        setMessage('Account created! Please check your email to verify your account.');
        setIsLogin(true);
      }
    } catch (error) {
      console.error('Auth error:', error);
      setError(error.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await authService.signOut();
      navigate('/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center py-5" 
         style={{background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 50%, #dee2e6 100%)'}}>
      {/* Background decorative elements */}
      <div className="position-absolute w-100 h-100 overflow-hidden">
        <div className="position-absolute rounded-circle" 
             style={{
               top: '-15rem', 
               right: '-15rem', 
               width: '30rem', 
               height: '30rem',
               background: 'linear-gradient(135deg, rgba(13, 110, 253, 0.08) 0%, rgba(102, 16, 242, 0.08) 100%)',
               filter: 'blur(4rem)'
             }}></div>
        <div className="position-absolute rounded-circle" 
             style={{
               bottom: '-15rem', 
               left: '-15rem', 
               width: '30rem', 
               height: '30rem',
               background: 'linear-gradient(45deg, rgba(102, 16, 242, 0.08) 0%, rgba(220, 53, 69, 0.08) 100%)',
               filter: 'blur(4rem)'
             }}></div>
      </div>

      <div className="position-relative" style={{maxWidth: '500px', width: '100%'}}>
        {/* Logo/Brand Section */}
        <div className="text-center mb-5">
          <div className="mx-auto d-flex align-items-center justify-content-center rounded-4 shadow-lg mb-5" 
               style={{
                 width: '6rem', 
                 height: '6rem', 
                 background: 'linear-gradient(135deg, #0d6efd 0%, #6610f2 100%)'
               }}>
            <svg className="text-white" style={{width: '3rem', height: '3rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <h1 className="display-3 fw-bold mb-3" 
              style={{background: 'linear-gradient(135deg, #0d6efd 0%, #6610f2 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'}}>
            Trading Journal
          </h1>
          <h2 className="h3 fw-semibold text-secondary mb-2">
            {isLogin ? 'Welcome back!' : 'Join us today!'}
          </h2>
          <p className="text-muted fs-5">
            {isLogin ? 'Sign in to continue your trading journey' : 'Create your account to get started'}
          </p>
        </div>

        {/* Form Card */}
        <div className="card border-0 shadow-lg" style={{background: 'rgba(255, 255, 255, 0.95)', backdropFilter: 'blur(20px)'}}>
          <div className="card-body p-5">
            <form onSubmit={handleSubmit}>
              {/* Email Field */}
              <div className="mb-4">
                <label htmlFor="email" className="form-label fw-semibold text-dark fs-5 mb-2">
                  Email Address
                </label>
                <div className="position-relative">
                  <div className="position-absolute top-50 start-0 translate-middle-y ps-4 text-muted">
                    <svg style={{width: '1.5rem', height: '1.5rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                    </svg>
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className="form-control ps-5 py-4 border-2 rounded-4 fs-5"
                    autoComplete="email"
                    required
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{borderColor: '#dee2e6', transition: 'all 0.3s ease'}}
                  />
                </div>
              </div>

              {/* Password Field */}
              <div className="mb-5">
                <label htmlFor="password" className="form-label fw-semibold text-dark fs-5 mb-2">
                  Password
                </label>
                <div className="position-relative">
                  <div className="position-absolute top-50 start-0 translate-middle-y ps-4 text-muted">
                    <svg style={{width: '1.5rem', height: '1.5rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-control ps-5 pe-5 py-4 border-2 rounded-4 fs-5"
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{borderColor: '#dee2e6', transition: 'all 0.3s ease'}}
                  />
                  <button
                    type="button"
                    className="btn btn-link position-absolute top-50 end-0 translate-middle-y pe-4 text-muted text-decoration-none"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <svg style={{width: '1.5rem', height: '1.5rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                      </svg>
                    ) : (
                      <svg style={{width: '1.5rem', height: '1.5rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Remember Me Checkbox - Only show for login */}
              {isLogin && (
                <div className="mb-4">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="rememberMe"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        style={{
                          cursor: 'pointer',
                          transform: rememberMe ? 'scale(1.1)' : 'scale(1)',
                          transition: 'all 0.2s ease'
                        }}
                      />
                      <label 
                        className="form-check-label fs-6" 
                        htmlFor="rememberMe" 
                        style={{
                          cursor: 'pointer',
                          color: rememberMe ? '#0d6efd' : '#6c757d',
                          fontWeight: rememberMe ? '600' : '400',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <svg className="me-2" style={{width: '1rem', height: '1rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728m-9.9-2.25h.01m3.537 3.537a.75.75 0 001.06 0l3.182-3.182a.75.75 0 00-1.06-1.06l-1.971 1.97-1.971-1.97a.75.75 0 00-1.06 1.06l3.182 3.182z" />
                        </svg>
                        Remember me for 30 days
                      </label>
                    </div>
                    <button
                      type="button"
                      className="btn btn-link text-decoration-none p-0 text-muted fs-6"
                      style={{color: '#6c757d'}}
                      onClick={() => {
                        // TODO: Implement forgot password functionality
                        alert('Forgot password functionality coming soon!');
                      }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="ms-4">
                    <small className="text-muted">
                      <svg className="me-1" style={{width: '0.875rem', height: '0.875rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      When enabled, you'll stay logged in even after closing your browser
                    </small>
                  </div>
                  {rememberMe && (
                    <div className="ms-4 mt-2">
                      <small className="text-success">
                        <svg className="me-1" style={{width: '0.875rem', height: '0.875rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Session will persist for 30 days
                      </small>
                    </div>
                  )}
                </div>
              )}

              {/* Error Messages */}
              {error && (
                <div className="alert alert-danger d-flex align-items-center rounded-4 mb-4" role="alert">
                  <svg className="text-danger me-3" style={{width: '1.5rem', height: '1.5rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="fs-6">{error}</span>
                </div>
              )}

              {/* Success Messages */}
              {message && (
                <div className="alert alert-success d-flex align-items-center rounded-4 mb-4" role="alert">
                  <svg className="text-success me-3" style={{width: '1.5rem', height: '1.5rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="fs-6">{message}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-100 py-4 fw-bold rounded-4 border-0 fs-5"
                style={{
                  background: 'linear-gradient(135deg, #0d6efd 0%, #6610f2 100%)',
                  transition: 'all 0.3s ease',
                  boxShadow: '0 8px 25px rgba(13, 110, 253, 0.3)'
                }}
                onMouseEnter={(e) => {
                  e.target.style.transform = 'translateY(-3px)';
                  e.target.style.boxShadow = '0 12px 35px rgba(13, 110, 253, 0.4)';
                }}
                onMouseLeave={(e) => {
                  e.target.style.transform = 'translateY(0)';
                  e.target.style.boxShadow = '0 8px 25px rgba(13, 110, 253, 0.3)';
                }}
              >
                {loading ? (
                  <span className="d-flex align-items-center justify-content-center">
                    <div className="spinner-border spinner-border-sm me-3" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                    <span className="fs-5">{isLogin ? 'Signing in...' : 'Creating account...'}</span>
                  </span>
                ) : (
                  <span className="d-flex align-items-center justify-content-center">
                    {isLogin ? (
                      <>
                        <svg className="me-3" style={{width: '1.5rem', height: '1.5rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                        </svg>
                        <span className="fs-5">Sign In</span>
                      </>
                    ) : (
                      <>
                        <svg className="me-3" style={{width: '1.5rem', height: '1.5rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                        </svg>
                        <span className="fs-5">Create Account</span>
                      </>
                    )}
                  </span>
                )}
              </button>
            </form>

            {/* Toggle Login/Signup */}
            <div className="text-center mt-5">
              <p className="text-muted fs-5 mb-0">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setError('');
                    setMessage('');
                  }}
                  className="btn btn-link text-decoration-none fw-bold p-0 ms-1"
                  style={{color: '#0d6efd'}}
                >
                  {isLogin ? 'Sign up' : 'Sign in'}
                </button>
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-5">
          <p className="text-muted fs-6 mb-1">Secure trading journal platform</p>
          <p className="text-muted fs-6 mb-0">© 2024 Trading Journal. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;