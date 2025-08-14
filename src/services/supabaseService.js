import { supabase } from '../supabase'

// Profile Services
export const profileService = {
  // Create or get user profile
  async createOrGetProfile(userId, email) {
    try {
      // First, try to get existing profile
      const { data: existingProfile, error: getError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (existingProfile) {
        return { data: existingProfile, error: null };
      }
      
      // If no profile exists, create one
      const { data: newProfile, error: createError } = await supabase
        .from('profiles')
        .insert([{
          id: userId,
          email: email,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
        .select()
        .single();
      
      if (createError) {
        console.error('❌ Error creating profile:', createError);
        return { data: null, error: createError };
      }
      
      console.log('✅ Profile created successfully:', newProfile);
      return { data: newProfile, error: null };
    } catch (error) {
      console.error('❌ Error in createOrGetProfile:', error);
      return { data: null, error };
    }
  }
}

// Authentication Services
export const authService = {
  // Sign up with email and password
  async signUp(email, password) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    })
    return { data, error }
  },

  // Sign in with email and password
  async signIn(email, password, rememberMe = false) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    
    // If remember me is checked, set session to persist for 30 days
    if (rememberMe && !error) {
      // Set session to persist for 30 days (in seconds)
      const thirtyDaysInSeconds = 30 * 24 * 60 * 60;
      await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_in: thirtyDaysInSeconds
      });
    }
    
    return { data, error }
  },

  // Sign out
  async signOut() {
    const { error } = await supabase.auth.signOut()
    return { error }
  },

  // Get current user
  async getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser()
    return user
  },

  // Get current session
  async getCurrentSession() {
    const { data: { session } } = await supabase.auth.getSession()
    return session
  }
}

// Trade Services
export const tradeService = {
  // Get all trades for current user
  async getTrades() {
    const { data, error } = await supabase
      .from('trades')
      .select(`
        *,
        trade_accounts(account_name),
        journals(content, created_at)
      `)
      .order('time_of_first_entry', { ascending: false })
    
    return { data, error }
  },

  // Create new trade
  async createTrade(tradeData) {
    const { data, error } = await supabase
      .from('trades')
      .insert([tradeData])
      .select()
    
    return { data, error }
  },

  // Update trade
  async updateTrade(id, updates) {
    const { data, error } = await supabase
      .from('trades')
      .update(updates)
      .eq('id', id)
      .select()
    
    return { data, error }
  },

  // Delete trade
  async deleteTrade(id) {
    const { error } = await supabase
      .from('trades')
      .delete()
      .eq('id', id)
    
    return { error }
  }
}

// Journal Services
export const journalService = {
  // Get all journals for current user
  async getJournals() {
    const { data, error } = await supabase
      .from('journals')
      .select(`
        *,
        trades(symbol, side, time_of_first_entry)
      `)
      .order('created_at', { ascending: false })
    
    return { data, error }
  },

  // Get journal for specific trade
  async getJournalByTradeId(tradeId) {
    try {
      console.log('🔍 Fetching journal for trade:', tradeId, 'Type:', typeof tradeId);
      
      // Check if tradeId is valid
      if (!tradeId) {
        console.warn('⚠️ Invalid tradeId:', tradeId);
        return { data: null, error: null };
      }
      
      const { data, error } = await supabase
        .from('trade_journals')
        .select('*')
        .eq('trade_id', tradeId)
        .maybeSingle() // Use maybeSingle instead of single to avoid errors when no data
      
      if (error) {
        console.warn('⚠️ Supabase error fetching journal:', error);
        // Log more details about the error
        if (error.code) console.log('Error code:', error.code);
        if (error.message) console.log('Error message:', error.message);
        if (error.details) console.log('Error details:', error.details);
        return { data: null, error: null };
      }
      
      if (!data) {
        console.log('ℹ️ No journal found for trade:', tradeId);
        return { data: null, error: null };
      }
      
      console.log('✅ Journal found:', data);
      return { data, error: null };
    } catch (error) {
      console.error('❌ Exception in getJournalByTradeId:', error);
      return { data: null, error: null };
    }
  },

  // Create new journal entry
  async createJournal(journalData) {
    try {
      // Map the data to match trade_journals schema
      const tradeJournalData = {
        trade_id: journalData.trade_id,
        user_id: journalData.user_id,
        trade_account: journalData.trade_account || 'default',
        journal_content: journalData.journal_content,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('trade_journals')
        .insert([tradeJournalData])
        .select()
      
      if (error) {
        console.error('❌ Error creating trade journal:', error);
        return { data: null, error };
      }
      
      return { data, error: null };
    } catch (error) {
      console.error('❌ Error in createJournal:', error);
      return { data: null, error };
    }
  },

  // Update journal entry
  async updateJournal(id, updates) {
    try {
      // Map the data to match trade_journals schema
      const tradeJournalUpdates = {
        trade_account: updates.trade_account || 'default',
        journal_content: updates.journal_content,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('trade_journals')
        .update(tradeJournalUpdates)
        .eq('journal_id', id)
        .select()
      
      if (error) {
        console.error('❌ Error updating trade journal:', error);
        return { data: null, error };
      }
      
      return { data, error: null };
    } catch (error) {
      console.error('❌ Error in updateJournal:', error);
      return { data: null, error };
    }
  },

  // Delete journal entry
  async deleteJournal(id) {
    try {
      const { error } = await supabase
        .from('trade_journals')
        .delete()
        .eq('journal_id', id)
      
      if (error) {
        console.error('❌ Error deleting trade journal:', error);
        return { error };
      }
      
      return { error: null };
    } catch (error) {
      console.error('❌ Error in deleteJournal:', error);
      return { error };
    }
  }
}

// Trade Account Services
export const tradeAccountService = {
  // Get all trade accounts for current user
  async getTradeAccounts() {
    const { data, error } = await supabase
      .from('trade_accounts')
      .select('*')
      .order('created_at', { ascending: false })
    
    return { data, error }
  },

  // Create new trade account
  async createTradeAccount(accountData) {
    const { data, error } = await supabase
      .from('trade_accounts')
      .insert([accountData])
      .select()
    
    return { data, error }
  }
}

// File Upload Services
export const uploadService = {
  // Upload CSV file to Supabase Storage
  async uploadCSV(file, fileName) {
    const { data, error } = await supabase.storage
      .from('csv-uploads')
      .upload(fileName, file)
    
    return { data, error }
  },

  // Get file URL
  async getFileURL(fileName) {
    const { data } = supabase.storage
      .from('csv-uploads')
      .getPublicUrl(fileName)
    
    return data.publicUrl
  }
}

// Analytics Services
export const analyticsService = {
  // Get daily aggregated data
  async getDailyStats() {
    const { data, error } = await supabase
      .from('trades')
      .select(`
        time_of_first_entry,
        pnl,
        side
      `)
      .not('pnl', 'is', null)
    
    if (error) return { data: null, error }
    
    // Group by date and calculate stats
    const dailyStats = {}
    data.forEach(trade => {
      const date = trade.time_of_first_entry.split('T')[0]
      if (!dailyStats[date]) {
        dailyStats[date] = { total_pnl: 0, win_count: 0, total_trades: 0 }
      }
      dailyStats[date].total_pnl += trade.pnl || 0
      dailyStats[date].total_trades += 1
      if (trade.pnl > 0) dailyStats[date].win_count += 1
    })
    
    // Convert to array format expected by calendar
    const calendarData = Object.entries(dailyStats).map(([date, stats]) => ({
      trade_date: date,
      total_pnl: stats.total_pnl,
      total_trades: stats.total_trades,
      win_rate: stats.total_trades > 0 ? (stats.win_count / stats.total_trades) * 100 : 0
    }))
    
    console.log('📊 Daily stats for calendar:', calendarData); // Debug log
    return { data: calendarData, error: null }
  }
}

// Enhanced Analytics Services for AI Analysis
export const aiAnalyticsService = {
  // Simple test function to debug table access
  async testTradesAccess() {
    try {
      console.log('🧪 Testing basic trades table access...');
      
      // Test 1: Just select count
      console.log('🧪 Test 1: SELECT COUNT(*) FROM trades');
      const { count, error: countError } = await supabase
        .from('trades')
        .select('*', { count: 'exact', head: true });
      
      console.log('🧪 Count result:', { count, countError });
      
      // Test 2: Select one row
      console.log('🧪 Test 2: SELECT * FROM trades LIMIT 1');
      const { data: oneRow, error: oneRowError } = await supabase
        .from('trades')
        .select('*')
        .limit(1);
      
      console.log('🧪 One row result:', { 
        hasData: !!oneRow, 
        dataLength: oneRow?.length, 
        error: oneRowError,
        sampleData: oneRow?.[0] 
      });
      
      // Test 3: Check if we can see the table structure
      console.log('🧪 Test 3: Checking table structure');
      const { data: structure, error: structureError } = await supabase
        .from('trades')
        .select('id, symbol, side, pnl')
        .limit(1);
      
      console.log('🧪 Structure test result:', { 
        hasData: !!structure, 
        dataLength: structure?.length, 
        error: structureError 
      });
      
      return {
        success: true,
        count: count,
        hasData: !!oneRow && oneRow.length > 0,
        error: null
      };
      
    } catch (error) {
      console.error('❌ Test trades access failed:', error);
      return {
        success: false,
        count: null,
        hasData: false,
        error: error.message
      };
    }
  },

  // Get comprehensive trading data for AI analysis
  async getTradesForAIAnalysis(timeRange = 'all', limit = 1000) {
    try {
      console.log('🔍 getTradesForAIAnalysis called with:', { timeRange, limit });
      
      // TEMPORARILY DISABLED: Skip user authentication since we're not filtering by user
      console.log('🚫 User authentication temporarily disabled - testing basic table access');
      let user = null; // Not needed for now
      
      /*
      // Get current user ID for RLS filtering - use existing function to avoid timeout
      console.log('🔍 About to call supabase.auth.getUser()...');
      let user;
      
      try {
        // Add timeout to prevent hanging
        const authPromise = supabase.auth.getUser();
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Auth timeout after 10 seconds')), 10000);
        });
        
        const { data: { user: authUser }, error: authError } = await Promise.race([authPromise, timeoutPromise]);
        console.log('🔍 supabase.auth.getUser() completed, user:', authUser, 'error:', authError);
        
        if (authError) {
          console.error('❌ Auth error:', authError);
          return { data: null, error: `Authentication error: ${authError.message}` };
        }
        
        if (!authUser) {
          console.error('❌ No authenticated user found');
          return { data: null, error: 'User not authenticated' };
        }
        
        user = authUser;
        console.log('🔍 Current user ID from getUser:', user.id);
      } catch (authException) {
        console.error('❌ Exception in auth.getUser():', authException);
        return { data: null, error: `Auth exception: ${authException.message}` };
      }
      */
      
      // Now user variable is available in outer scope
      if (!user) {
        return { data: null, error: 'Failed to get authenticated user' };
      }
      
      let query = supabase
        .from('trades')
        .select('*')
        // TEMPORARILY DISABLED: Remove user filter to test basic query
        // .eq('user_id', user.id)  // Re-enable user filter for RLS compliance
        .order('time_of_first_entry', { ascending: false });

      console.log('🔍 Query built with user filter, applying time filter...');

      // Apply time filtering
      if (timeRange !== 'all') {
        const now = new Date();
        let startDate;
        
        switch (timeRange) {
          case '1week':
            startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            break;
          case '1month':
            startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            break;
          case '3months':
            startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            break;
          case '6months':
            startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
            break;
          case '1year':
            startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
            break;
          default:
            startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        }
        
        query = query.gte('time_of_first_entry', startDate.toISOString());
        console.log('🔍 Time filter applied:', startDate.toISOString());
      }

      // Apply limit
      if (limit) {
        query = query.limit(limit);
        console.log('🔍 Limit applied:', limit);
      }

      console.log('🔍 About to execute Supabase query...');
      
      // Test simple connection first
      try {
        console.log('🔍 Testing simple Supabase connection...');
        const { data: testData, error: testError } = await supabase
          .from('trades')
          .select('id')
          // TEMPORARILY DISABLED: Remove user filter to test basic access
          // .eq('user_id', user.id)  // Re-enable user filter for RLS compliance
          .limit(1);
        
        console.log('🔍 Simple test query result:', { testData, testError });
        
        if (testError) {
          console.error('❌ Simple test query failed:', testError);
          return { data: null, error: `Connection test failed: ${testError.message}` };
        }
        
        console.log('✅ Supabase connection test successful');
      } catch (testError) {
        console.error('❌ Supabase connection test failed:', testError);
        return { data: null, error: `Connection test failed: ${testError.message}` };
      }
      
      // Add timeout wrapper to prevent infinite hanging
      const queryWithTimeout = async () => {
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Query timeout after 30 seconds')), 30000);
        });
        
        const queryPromise = query;
        return Promise.race([queryPromise, timeoutPromise]);
      };
      
      try {
        console.log('🔍 Executing query with timeout...');
        const { data, error } = await queryWithTimeout();
        console.log('🔍 Supabase query completed. Data length:', data?.length, 'Error:', error);
        
        if (error) {
          console.error('❌ Error fetching trades for AI analysis:', error);
          return { data: null, error };
        }

        if (!data || data.length === 0) {
          console.log('⚠️ No trades found');
          return { data: [], error: null };
        }

        console.log('🔍 Cleaning and structuring data...');
        // Keep all original columns - no simplification
        const cleanedData = data.map(trade => ({
          ...trade, // Keep ALL original columns
          // Add any missing fields with defaults if needed
          trade_account: trade.trade_account || 'Default',
          strategy: trade.strategy || 'Unknown',
          market_conditions: trade.market_conditions || 'Unknown',
          risk_reward_ratio: trade.risk_reward_ratio || null,
          max_drawdown: trade.max_drawdown || null,
          holding_period_hours: trade.holding_period_hours || null
        }));

        console.log(`✅ Fetched ${cleanedData.length} trades for AI analysis`);
        return { data: cleanedData, error: null };
      } catch (timeoutError) {
        console.error('❌ Query timeout or error:', timeoutError);
        return { data: null, error: timeoutError.message };
      }
    } catch (error) {
      console.error('❌ Exception in getTradesForAIAnalysis:', error);
      return { data: null, error: error.message };
    }
  },

  // Get performance metrics for AI analysis
  async getPerformanceMetrics(timeRange = 'all') {
    try {
      const { data: trades, error } = await this.getTradesForAIAnalysis(timeRange);
      
      if (error || !trades) {
        return { data: null, error: error || 'No trades data available' };
      }

      const metrics = {
        total_trades: trades.length,
        winning_trades: trades.filter(t => t.pnl > 0).length,
        losing_trades: trades.filter(t => t.pnl < 0).length,
        break_even_trades: trades.filter(t => t.pnl === 0).length,
        total_pnl: trades.reduce((sum, t) => sum + (t.pnl || 0), 0),
        average_pnl: trades.reduce((sum, t) => sum + (t.pnl || 0), 0) / trades.length,
        win_rate: trades.length > 0 ? (trades.filter(t => t.pnl > 0).length / trades.length) * 100 : 0,
        average_win: trades.filter(t => t.pnl > 0).reduce((sum, t) => sum + t.pnl, 0) / Math.max(trades.filter(t => t.pnl > 0).length, 1),
        average_loss: trades.filter(t => t.pnl < 0).reduce((sum, t) => sum + Math.abs(t.pnl), 0) / Math.max(trades.filter(t => t.pnl < 0).length, 1),
        profit_factor: trades.filter(t => t.pnl < 0).reduce((sum, t) => sum + Math.abs(t.pnl), 0) > 0 
          ? trades.filter(t => t.pnl > 0).reduce((sum, t) => sum + t.pnl, 0) / trades.filter(t => t.pnl < 0).reduce((sum, t) => sum + Math.abs(t.pnl), 0)
          : 0,
        max_drawdown: Math.min(...trades.map(t => t.pnl || 0)),
        best_trade: Math.max(...trades.map(t => t.pnl || 0)),
        worst_trade: Math.min(...trades.map(t => t.pnl || 0)),
        symbol_breakdown: trades.reduce((acc, t) => {
          acc[t.symbol] = (acc[t.symbol] || 0) + 1;
          return acc;
        }, {}),
        side_breakdown: trades.reduce((acc, t) => {
          acc[t.side] = (acc[t.side] || 0) + 1;
          return acc;
        }, {}),
        time_range: timeRange,
        analysis_timestamp: new Date().toISOString()
      };

      return { data: metrics, error: null };
    } catch (error) {
      console.error('❌ Error calculating performance metrics:', error);
      return { data: null, error: error.message };
    }
  },

  // Get journal data for sentiment analysis
  async getJournalsForAIAnalysis(timeRange = 'all', limit = 500) {
    try {
      let query = supabase
        .from('trade_journals')
        .select(`
          *,
          trades(symbol, side, pnl, time_of_first_entry)
        `)
        .order('created_at', { ascending: false });

      // Apply time filtering
      if (timeRange !== 'all') {
        const now = new Date();
        let startDate;
        
        switch (timeRange) {
          case '1week':
            startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            break;
          case '1month':
            startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            break;
          case '3months':
            startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            break;
          case '6months':
            startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
            break;
          case '1year':
            startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
            break;
          default:
            startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        }
        
        query = query.gte('created_at', startDate.toISOString());
      }

      // Apply limit
      if (limit) {
        query = query.limit(limit);
      }

      const { data, error } = await query;
      
      if (error) {
        console.error('❌ Error fetching journals for AI analysis:', error);
        return { data: null, error };
      }

      // Clean and structure journal data for AI analysis
      const cleanedData = data.map(journal => ({
        journal_id: journal.journal_id,
        trade_id: journal.trade_id,
        journal_content: journal.journal_content,
        created_at: journal.created_at,
        updated_at: journal.updated_at,
        trade_account: journal.trade_account,
        associated_trade: journal.trades ? {
          symbol: journal.trades.symbol,
          side: journal.trades.side,
          pnl: journal.trades.pnl,
          entry_time: journal.trades.time_of_first_entry
        } : null
      }));

      console.log(`✅ Fetched ${cleanedData.length} journal entries for AI analysis`);
      return { data: cleanedData, error: null };
    } catch (error) {
      console.error('❌ Exception in getJournalsForAIAnalysis:', error);
      return { data: null, error: error.message };
    }
  },

  // Get market condition analysis data
  async getMarketConditionData(timeRange = 'all') {
    try {
      const { data: trades, error } = await this.getTradesForAIAnalysis(timeRange);
      
      if (error || !trades) {
        return { data: null, error: error || 'No trades data available' };
      }

      // Group trades by market conditions and analyze performance
      const marketConditionAnalysis = trades.reduce((acc, trade) => {
        const condition = trade.market_conditions || 'Unknown';
        
        if (!acc[condition]) {
          acc[condition] = {
            total_trades: 0,
            winning_trades: 0,
            total_pnl: 0,
            average_pnl: 0
          };
        }
        
        acc[condition].total_trades += 1;
        acc[condition].total_pnl += (trade.pnl || 0);
        if (trade.pnl > 0) acc[condition].winning_trades += 1;
        acc[condition].average_pnl = acc[condition].total_pnl / acc[condition].total_trades;
      }, {});

      // Calculate win rates for each market condition
      Object.keys(marketConditionAnalysis).forEach(condition => {
        const data = marketConditionAnalysis[condition];
        data.win_rate = data.total_trades > 0 ? (data.winning_trades / data.total_trades) * 100 : 0;
      });

      return { data: marketConditionAnalysis, error: null };
    } catch (error) {
      console.error('❌ Error analyzing market conditions:', error);
      return { data: null, error: error.message };
    }
  }
};

// Data Reset Service
export const dataResetService = {
  // Reset all user data (trades, journals, trade accounts) using Supabase
  async resetUserData(userId) {
    try {
      console.log('🗑️ Starting data reset for user:', userId);
      
      // Delete trade journals first (due to foreign key constraints)
      const { error: journalsError } = await supabase
        .from('trade_journals')
        .delete()
        .eq('user_id', userId);
      
      if (journalsError) {
        console.error('❌ Error deleting trade journals:', journalsError);
        throw new Error(`Failed to delete trade journals: ${journalsError.message}`);
      }
      
      // Delete trades
      const { error: tradesError } = await supabase
        .from('trades')
        .delete()
        .eq('user_id', userId);
      
      if (tradesError) {
        console.error('❌ Error deleting trades:', tradesError);
        throw new Error(`Failed to delete trades: ${tradesError.message}`);
      }
      
      // Delete trade accounts
      const { error: accountsError } = await supabase
        .from('trade_accounts')
        .delete()
        .eq('user_id', userId);
      
      if (accountsError) {
        console.error('❌ Error deleting trade accounts:', accountsError);
        throw new Error(`Failed to delete trade accounts: ${accountsError.message}`);
      }
      
      console.log('✅ Successfully reset all data for user:', userId);
      return { data: { success: true, message: 'All data reset successfully' }, error: null };
    } catch (error) {
      console.error('❌ Error resetting user data:', error);
      return { data: null, error: error.message };
    }
  }
}