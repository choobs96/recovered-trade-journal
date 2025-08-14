import React, { useState, useEffect, useMemo } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import NavBar from './components/Navbar';
import Table from './components/Table';
import TradeForm from './components/TradeForm';
import LoginPage from './components/LoginPage';
import FileUpload from './components/FileUpload';
import Journals from './components/Journals';
import Insights from './components/Insights';
// AIAnalysis temporarily disabled
// import AIAnalysis from './components/AIAnalysis';
import { authService, tradeService, analyticsService, profileService, dataResetService } from './services/supabaseService';
import { supabase } from './supabase';

import 'primereact/resources/themes/lara-light-indigo/theme.css';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';

// Add FullCalendar
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import aggregatedData from './components/AggregatedStats';

function App() {
  const [toggleAdd, setToggleAdd] = useState(false);
  const [toggleManualTrade, setToggleManualTrade] = useState(false);
  const [toggleLogin, setToggleLogin] = useState(false);
  const [toggleJournals, setToggleJournals] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null); // State to store data from Supabase
  const [aggData, setAggData] = useState(null); // State to store agg data from Supabase
  const [refreshTrigger, setRefreshTrigger] = useState(0); // Trigger for data refresh
  const [showManualTradeForm, setShowManualTradeForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true); // Loading state for auth check
  const [selectedDate, setSelectedDate] = useState(null); // Add date filter state

  // Check authentication on app load
  useEffect(() => {
    const checkAuth = async () => {
      console.log('🔍 Checking authentication...');
      setIsLoading(true);
      
      // Add timeout to prevent infinite loading
      const timeoutId = setTimeout(() => {
        console.log('⚠️ Authentication check timeout - forcing continue');
        setIsLoading(false);
        setAuthenticated(false);
      }, 5000); // 5 second timeout
      
      try {
        console.log('🔍 Attempting to connect to Supabase...');
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('❌ Supabase auth error:', error);
          throw error;
        }
        
        console.log('🔍 Session data:', session);
        
        if (session) {
          console.log('✅ User is authenticated:', session.user.email);
          setUser(session.user);
          setAuthenticated(true);
          
          // Ensure user profile exists
          try {
            console.log('🔍 Ensuring profile exists for existing session user:', session.user.id);
            const { data: profile, error: profileError } = await profileService.createOrGetProfile(
              session.user.id, 
              session.user.email
            );
            if (profileError) {
              console.error('❌ Error ensuring profile exists:', profileError);
            } else {
              console.log('✅ Profile confirmed for existing session user:', profile);
            }
          } catch (error) {
            console.error('❌ Error in profile creation:', error);
          }
        } else {
          console.log('❌ No session found, user is not authenticated');
          setUser(null);
          setAuthenticated(false);
        }
      } catch (error) {
        console.error('❌ Error checking authentication:', error);
        setUser(null);
        setAuthenticated(false);
      } finally {
        clearTimeout(timeoutId);
        setIsLoading(false);
        console.log('✅ Authentication check completed');
      }
    };

    checkAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('🔍 Auth state change event:', event, session);
        console.log('🔍 Current state before change - authenticated:', authenticated, 'user:', user);
        
        if (event === 'SIGNED_IN' && session) {
          console.log('✅ User signed in:', session.user.email);
          setUser(session.user);
          setAuthenticated(true);
          
          // Ensure user profile exists
          try {
            console.log('🔍 Ensuring profile exists for signed-in user:', session.user.id);
            const { data: profile, error: profileError } = await profileService.createOrGetProfile(
              session.user.id, 
              session.user.email
            );
            if (profileError) {
              console.error('❌ Error ensuring profile exists:', profileError);
            } else {
              console.log('✅ Profile confirmed for user:', profile);
            }
          } catch (error) {
            console.error('❌ Error in profile creation:', error);
          }
        } else if (event === 'SIGNED_OUT') {
          console.log('❌ User signed out - clearing all state');
          setUser(null);
          setAuthenticated(false);
          setData(null);
          setAggData(null);
          setToggleAdd(false);
          setToggleManualTrade(false);
          setToggleLogin(false);
          setToggleJournals(false);
          setShowManualTradeForm(false);
          setSelectedDate(null);
          setRefreshTrigger(0);
          console.log('✅ All state cleared after sign out');
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // Fetch data from Supabase when authenticated
  useEffect(() => {
    if (authenticated && user) {
      const fetchData = async () => {
        try {
          const { data: tradesData, error: tradesError } = await tradeService.getTrades();
          if (tradesError) throw tradesError;
          
          setData(tradesData);
          console.log('Fetched trades data:', tradesData);
        } catch (error) {
          console.error('Error fetching trades data:', error);
        }
      };

      fetchData();
    }
  }, [authenticated, user, refreshTrigger]);

  // Fetch agg data from Supabase when authenticated
  useEffect(() => {
    if (authenticated && user) {
      const fetchAggData = async () => {
        try {
          const { data: dailyStats, error: statsError } = await analyticsService.getDailyStats();
          if (statsError) throw statsError;
          
          setAggData(dailyStats);
          console.log('Fetched aggregated data:', dailyStats);
        } catch (error) {
          console.error('Error fetching aggregated data:', error);
        }
      };

      fetchAggData();
    }
  }, [authenticated, user, refreshTrigger]);

  // Handle logout
  const handleLogout = async () => {
    try {
      console.log('🔍 Starting logout process...');
      
      // Clear local state first
      setData(null);
      setAggData(null);
      
      // Sign out from Supabase (this will trigger the auth state change listener)
      const { error } = await authService.signOut();
      
      if (error) {
        console.error('❌ Error during Supabase signOut:', error);
        // Even if Supabase fails, clear local state
        setAuthenticated(false);
        setUser(null);
      } else {
        console.log('✅ Supabase signOut successful, waiting for auth state change...');
        // Don't manually set state here - let the auth listener handle it
      }
    } catch (error) {
      console.error('❌ Error during logout:', error);
      // Fallback: clear state even if there's an error
      setAuthenticated(false);
      setUser(null);
      setData(null);
      setAggData(null);
    }
  };

  // Handle data reset
  const handleResetData = async () => {
    if (!user) return;
    
    const confirmed = window.confirm(
      '⚠️ WARNING: This will permanently delete ALL your trades, journals, and trade accounts!\n\n' +
      'This action cannot be undone. Are you sure you want to continue?'
    );
    
    if (!confirmed) return;
    
    try {
      console.log('🗑️ Resetting user data...');
      const { data: result, error } = await dataResetService.resetUserData(user.id);
      
      if (error) {
        alert(`❌ Failed to reset data: ${error}`);
        return;
      }
      
      alert(`✅ ${result.message}\n\nYour data has been reset. The page will refresh to show the changes.`);
      
      // Refresh data and reset state
      setData(null);
      setAggData(null);
      setRefreshTrigger(prev => prev + 1);
      
    } catch (error) {
      console.error('❌ Error resetting data:', error);
      alert(`❌ Failed to reset data: ${error.message}`);
    }
  };

  // Function to refresh data
  const refreshData = () => {
    setRefreshTrigger(prev => prev + 1);
  }

  // Toggle the trade form
  function toggleTradeForm() {
    setToggleAdd((prevState) => !prevState);
  }

  // Toggle the manual trade form
  const toggleManualTradeForm = () => {
    setShowManualTradeForm(!showManualTradeForm);
  };

  // Handle calendar day click to filter trades
  const handleCalendarDayClick = (dateString) => {
    console.log('📅 Calendar day clicked, filtering to:', dateString);
    setSelectedDate(dateString);
  };

  // Clear date filter
  const clearDateFilter = () => {
    setSelectedDate(null);
  };

  // Filter data based on selected date
  const filteredData = useMemo(() => {
    if (!selectedDate || !data) return data;
    
    return data.filter(trade => {
      const tradeDate = trade.time_of_first_entry?.split('T')[0];
      return tradeDate === selectedDate;
    });
  }, [data, selectedDate]);

  function toggleLoginForm() {
    setToggleLogin((prevState) => !prevState);
  }

  function toggleJournalsForm() {
    setToggleJournals((prevState) => !prevState);
  }

  const TradeCalendar = ({ trades = [], onDayClick, selectedDate }) => {
    console.log('🔍 Calendar received trades:', trades); // Debug log
    
    // Transform aggregated daily data into calendar events
    const events = trades.map(dayData => {
      const date = new Date(dayData.trade_date);
      const totalPnl = dayData.total_pnl || 0;
      const totalTrades = dayData.total_trades || 0;
      const winRate = dayData.win_rate || 0;
      const isSelected = selectedDate === dayData.trade_date;
      
      console.log('📅 Creating calendar event for day:', dayData.trade_date, 'P&L:', totalPnl, 'Trades:', totalTrades); // Debug log
      
      // Create lighter gradient colors for better readability
      let backgroundColor = totalPnl >= 0 
        ? 'rgba(40, 167, 69, 0.15)'  // Light green background
        : 'rgba(220, 53, 69, 0.15)'; // Light red background
      
      let borderColor = totalPnl >= 0 
        ? 'rgba(40, 167, 69, 0.3)'   // Slightly darker green border
        : 'rgba(220, 53, 69, 0.3)';  // Slightly darker red border
      
      // If this day is selected, make it more prominent
      if (isSelected) {
        backgroundColor = totalPnl >= 0 
          ? 'rgba(40, 167, 69, 0.25)'  // More prominent green
          : 'rgba(220, 53, 69, 0.25)'; // More prominent red
        borderColor = totalPnl >= 0 
          ? 'rgba(40, 167, 69, 0.6)'   // Much darker green border
          : 'rgba(220, 53, 69, 0.6)';  // Much darker red border
      }
      
      const textColor = '#000000'; // Black text for better readability
      
      return {
        id: dayData.trade_date,
        title: `${totalTrades} trade${totalTrades !== 1 ? 's' : ''} • $${totalPnl.toFixed(2)} • ${winRate.toFixed(1)}% win`,
        start: date,
        end: date, // Same day event
        allDay: true, // Full day event
        backgroundColor: backgroundColor,
        borderColor: borderColor,
        textColor: textColor,
        borderWidth: 2,
        extendedProps: {
          dayData: dayData
        }
      };
    });
    
    console.log('📅 Calendar events created:', events); // Debug log

    const handleEventClick = ({ event }) => {
      const dayData = event.extendedProps.dayData;
      console.log('Calendar day clicked:', dayData);
      
      // Call the filter function to show only trades from this day
      if (onDayClick) {
        onDayClick(dayData.trade_date);
      }
    };

    return (
      <div className="content-section">
        <div className="content-card">
          <div className="d-flex align-items-center justify-content-between mb-3">
            <h6 className="mb-0 fw-semibold">Trade Calendar</h6>
            <div className="text-muted small">
              {trades.length} trades mapped to calendar
            </div>
          </div>
          <div className="calendar-container">
            <FullCalendar
              plugins={[dayGridPlugin]}
              initialView="dayGridMonth"
              events={events}
              eventClick={handleEventClick}
              height="auto"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth'
              }}
              dayMaxEvents={false} // Don't limit events per day
              moreLinkClick="popover"
              eventDisplay="background" // Show as background instead of block
              eventTimeFormat={{
                hour: '2-digit',
                minute: '2-digit',
                meridiem: false
              }}
              dayCellClassNames="calendar-day-cell"
              eventClassNames="calendar-event"
            />
          </div>
        </div>
      </div>
    );
  };

  // Main Dashboard Component
  const Dashboard = () => (
    <>
      {data ? (
        <>
          {/* Date Filter Header */}
          {selectedDate && (
            <div className="content-section">
              <div className="content-card">
                <div className="d-flex align-items-center justify-content-between">
                  <div>
                    <h6 className="mb-0 fw-semibold">
                      📅 Trades for {new Date(selectedDate).toLocaleDateString('en-GB', { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    </h6>
                    <small className="text-muted">
                      Showing {filteredData?.length || 0} trades from this day
                    </small>
                  </div>
                  <button 
                    className="btn btn-outline-secondary btn-sm"
                    onClick={clearDateFilter}
                  >
                    ✕ Clear Filter
                  </button>
                </div>
              </div>
            </div>
          )}
          
          <Table tradedata={filteredData || data} />
          {aggData && aggData.length > 0 ? (
            <TradeCalendar 
              trades={aggData} 
              onDayClick={handleCalendarDayClick}
              selectedDate={selectedDate}
            />
          ) : (
            <p>No trade data available</p>
          )}
        </>
      ) : (
        <p>Loading data...</p>
      )}
    </>
  );

  // Protected Route Component
  const ProtectedRoute = ({ children }) => {
    if (!authenticated) {
      return <Navigate to="/login" replace />;
    }
    return children;
  };

  console.log('App render - authenticated:', authenticated, 'user:', user, 'data:', data, 'isLoading:', isLoading);
  
  // Add error boundary for debugging
  try {
    // Show loading state while checking authentication
    if (isLoading) {
      return (
        <div className="min-vh-100 d-flex align-items-center justify-content-center" 
             style={{background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 50%, #dee2e6 100%)'}}>
          <div className="text-center">
            <div className="spinner-border text-primary" style={{width: '4rem', height: '4rem'}} role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
            <p className="text-muted mt-3 fs-5">Loading...</p>
            <button 
              className="btn btn-outline-primary mt-3" 
              onClick={() => {
                console.log('🔄 Manual bypass of loading state');
                setIsLoading(false);
                setAuthenticated(false);
              }}
            >
              Skip Loading (Debug)
            </button>
          </div>
        </div>
      );
    }

    // If not authenticated, show only the login page
    if (!authenticated) {
      console.log('🔍 Rendering login page - user not authenticated');
      return (
        <Routes>
          <Route path="*" element={<LoginPage />} />
        </Routes>
      );
    }

    // If authenticated, show the main app
    console.log('🔍 Rendering main app - user authenticated');
    return (
      <>
        <header>
          <NavBar
            onToggleForm={toggleTradeForm}
            onToggleManualTrade={toggleManualTradeForm}
            onToggleLogin={toggleLoginForm}
            onToggleJournals={toggleJournalsForm}
            onLoginupdate={authenticated}
            onLogout={handleLogout}
            onResetData={handleResetData}
          />
        </header>
        <main className="app-container">
          {/* Modal Overlays */}
          {toggleAdd && <FileUpload onUploadClose={() => toggleTradeForm()} onUploadSuccess={refreshData} />}
          {showManualTradeForm && <TradeForm onClose={() => toggleManualTradeForm()} onTradeCreated={refreshData} />}
          {toggleLogin && <LoginPage onLoginClose={() => toggleLoginForm()} onLogin={() => {}} />}
          {toggleJournals && <Journals onClose={() => toggleJournalsForm()} />}

          {/* Main Content Routes */}
          <div className="main-content-wrapper">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/insights" element={<Insights tradedata={data} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </>
    );
  } catch (error) {
    console.error('Error rendering App component:', error);
    return (
      <div style={{ padding: '20px', color: 'red' }}>
        <h1>Error occurred</h1>
        <p>{error.message}</p>
        <pre>{error.stack}</pre>
      </div>
    );
  }
}

export default App;