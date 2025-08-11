import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://ozelvbfdrdjpjoahotcr.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96ZWx2YmZkcmRqcGpvYWhvdGNyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ4MzE1ODgsImV4cCI6MjA3MDQwNzU4OH0.xOry1g0UMvOXsUqoAxoPf-kXi9Myi7u5vTNgTCK676o'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
