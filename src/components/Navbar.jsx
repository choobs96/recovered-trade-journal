import { useNavigate, useLocation } from 'react-router-dom';

export default function NavBar(props) {
  const login_status = props.onLoginupdate;
  const navigate = useNavigate();
  const location = useLocation();

  const handleInsightsClick = (e) => {
    e.preventDefault();
    navigate('/insights');
  };

  // AI Analysis temporarily disabled
  // const handleAIAnalysisClick = (e) => {
  //   e.preventDefault();
  //   navigate('/ai-analysis');
  // };

  const handleHomeClick = (e) => {
    e.preventDefault();
    navigate('/');
  };

  return (
    <nav className="navbar navbar-expand-lg border-0 shadow-sm" 
         style={{
           background: 'rgba(255, 255, 255, 0.95)',
           backdropFilter: 'blur(20px)',
           borderBottom: '1px solid rgba(0, 0, 0, 0.08)'
         }}>
      <div className="container-fluid px-4">
        {/* Left Side - Branding */}
        <a className="navbar-brand d-flex align-items-center text-decoration-none" 
           href="#" 
           onClick={handleHomeClick}
           style={{color: '#0d6efd'}}>
          <div className="d-flex align-items-center justify-content-center rounded-3 me-3" 
               style={{
                 width: '2.5rem', 
                 height: '2.5rem', 
                 background: 'linear-gradient(135deg, #0d6efd 0%, #6610f2 100%)'
               }}>
            <svg className="text-white" style={{width: '1.25rem', height: '1.25rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <span className="fw-bold fs-4">Trading Journal</span>
        </a>

        {/* Navbar Toggle for Mobile */}
        <button
          className="navbar-toggler border-0 shadow-none"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarNav"
          aria-controls="navbarNav"
          aria-expanded="false"
          aria-label="Toggle navigation"
          style={{border: 'none', outline: 'none'}}
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        {/* Navbar Links */}
        <div className="collapse navbar-collapse" id="navbarNav">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            <li className="nav-item me-3">
              <a 
                className={`nav-link fw-medium px-3 py-2 rounded-3 text-decoration-none ${location.pathname === '/' ? 'active' : ''}`} 
                href="#" 
                onClick={handleHomeClick}
                style={{
                  color: location.pathname === '/' ? '#0d6efd' : '#6c757d',
                  background: location.pathname === '/' ? 'rgba(13, 110, 253, 0.1)' : 'transparent',
                  transition: 'all 0.3s ease'
                }}
              >
                <svg className="me-2" style={{width: '1.125rem', height: '1.125rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                Historical Trades
              </a>
            </li>
            <li className="nav-item me-3">
              <a 
                className={`nav-link fw-medium px-3 py-2 rounded-3 text-decoration-none ${location.pathname === '/insights' ? 'active' : ''}`} 
                href="#" 
                onClick={handleInsightsClick}
                style={{
                  color: location.pathname === '/insights' ? '#0d6efd' : '#6c757d',
                  background: location.pathname === '/insights' ? 'rgba(13, 110, 253, 0.1)' : 'transparent',
                  transition: 'all 0.3s ease'
                }}
              >
                <svg className="me-2" style={{width: '1.125rem', height: '1.125rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2zm0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                Insights & Analytics
              </a>
            </li>
            <li className="nav-item me-3">
              <a className="nav-link fw-medium px-3 py-2 rounded-3 text-decoration-none text-muted" 
                 href="#" 
                 onClick={props.onToggleForm}
                 style={{transition: 'all 0.3s ease'}}
                 onMouseEnter={(e) => {
                   e.target.style.color = '#0d6efd';
                   e.target.style.background = 'rgba(13, 110, 253, 0.1)';
                 }}
                 onMouseLeave={(e) => {
                   e.target.style.color = '#6c757d';
                   e.target.style.background = 'transparent';
                 }}>
                <svg className="me-2" style={{width: '1.125rem', height: '1.125rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                </svg>
                Import Paper Trades
              </a>
            </li>
            <li className="nav-item me-3">
              <a className="nav-link fw-medium px-3 py-2 rounded-3 text-decoration-none text-muted" 
                 href="#" 
                 onClick={props.onToggleManualTrade}
                 style={{transition: 'all 0.3s ease'}}
                 onMouseEnter={(e) => {
                   e.target.style.color = '#0d6efd';
                   e.target.style.background = 'rgba(13, 110, 253, 0.1)';
                 }}
                 onMouseLeave={(e) => {
                   e.target.style.color = '#6c757d';
                   e.target.style.background = 'transparent';
                 }}>
                <svg className="me-2" style={{width: '1.125rem', height: '1.125rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Create Trade
              </a>
            </li>
          </ul>

          {/* Right Side - Login/Logout Button */}
          <ul className="navbar-nav ms-auto">
            {login_status ? (
              <>
                <li className="nav-item me-2">
                  <button 
                    className="btn btn-outline-warning px-3 py-2 rounded-3 fw-medium border-2"
                    onClick={props.onResetData}
                    style={{
                      transition: 'all 0.3s ease',
                      borderColor: '#ffc107',
                      color: '#856404'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = '#ffc107';
                      e.target.style.color = '#212529';
                      e.target.style.transform = 'translateY(-2px)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'transparent';
                      e.target.style.color = '#856404';
                      e.target.style.transform = 'translateY(0)';
                    }}
                    title="Delete all trades, journals, and trade accounts for current user">
                    <svg className="me-2" style={{width: '1.125rem', height: '1.125rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    Reset Data
                  </button>
                </li>
                <li className="nav-item">
                  <button 
                    className="btn btn-outline-danger px-4 py-2 rounded-3 fw-medium border-2"
                    onClick={props.onLogout}
                    style={{
                      transition: 'all 0.3s ease',
                      borderColor: '#dc3545'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = '#dc3545';
                      e.target.style.color = 'white';
                      e.target.style.transform = 'translateY(-2px)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'transparent';
                      e.target.style.color = '#dc3545';
                      e.target.style.transform = 'translateY(0)';
                    }}>
                    <svg className="me-2" style={{width: '1.125rem', height: '1.125rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Logout
                  </button>
                </li>
              </>
            ) : (
              <li className="nav-item">
                <button 
                  className="btn btn-primary px-4 py-2 rounded-3 fw-medium"
                  onClick={props.onToggleLogin}
                  style={{
                    background: 'linear-gradient(135deg, #0d6efd 0%, #6610f2 100%)',
                    border: 'none',
                    transition: 'all 0.3s ease',
                    boxShadow: '0 4px 15px rgba(13, 110, 253, 0.3)'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.transform = 'translateY(-2px)';
                    e.target.style.boxShadow = '0 6px 20px rgba(13, 110, 253, 0.4)';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = 'translateY(0)';
                    e.target.style.boxShadow = '0 4px 15px rgba(13, 110, 253, 0.3)';
                  }}>
                  <svg className="me-2" style={{width: '1.125rem', height: '1.125rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                  </svg>
                  Login
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}