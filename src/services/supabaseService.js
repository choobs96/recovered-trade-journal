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
  async signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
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