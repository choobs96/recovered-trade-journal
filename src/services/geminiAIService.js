import config from '../config.js';

class GeminiAIService {
  constructor() {
    this.apiKey = config.gemini.apiKey;
    this.model = config.gemini.model;
    this.baseUrl = config.gemini.baseUrl;
    
    if (!this.apiKey) {
      console.warn('⚠️ Gemini API key not configured. Set VITE_GEMINI_API_KEY in your environment variables.');
    }
  }

  // Check if Gemini AI is enabled and configured
  isEnabled() {
    return config.features.enableGeminiAI && !!this.apiKey;
  }

  // Generate comprehensive trading performance analysis
  async analyzeTradingPerformance(tradesData, timeRange = 'all') {
    if (!this.isEnabled()) {
      throw new Error('Gemini AI is not enabled or configured');
    }

    try {
      const prompt = this.buildTradingAnalysisPrompt(tradesData, timeRange);
      const response = await this.callGeminiAPI(prompt);
      
      return {
        success: true,
        analysis: response,
        timestamp: new Date().toISOString(),
        dataPoints: tradesData.length
      };
    } catch (error) {
      console.error('❌ Error analyzing trading performance:', error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Analyze specific trading patterns
  async analyzeTradingPatterns(tradesData, patternType = 'general') {
    if (!this.isEnabled()) {
      throw new Error('Gemini AI is not enabled or configured');
    }

    try {
      const prompt = this.buildPatternAnalysisPrompt(tradesData, patternType);
      const response = await this.callGeminiAPI(prompt);
      
      return {
        success: true,
        patternAnalysis: response,
        patternType,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('❌ Error analyzing trading patterns:', error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Get trading recommendations based on historical data
  async getTradingRecommendations(tradesData, riskProfile = 'moderate') {
    if (!this.isEnabled()) {
      throw new Error('Gemini AI is not enabled or configured');
    }

    try {
      const prompt = this.buildRecommendationsPrompt(tradesData, riskProfile);
      const response = await this.callGeminiAPI(prompt);
      
      return {
        success: true,
        recommendations: response,
        riskProfile,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('❌ Error getting trading recommendations:', error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Analyze journal entries for sentiment and insights
  async analyzeJournalSentiment(journalsData) {
    if (!this.isEnabled()) {
      throw new Error('Gemini AI is not enabled or configured');
    }

    try {
      const prompt = this.buildJournalAnalysisPrompt(journalsData);
      const response = await this.callGeminiAPI(prompt);
      
      return {
        success: true,
        sentimentAnalysis: response,
        timestamp: new Date().toISOString(),
        journalsAnalyzed: journalsData.length
      };
    } catch (error) {
      console.error('❌ Error analyzing journal sentiment:', error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Build comprehensive trading analysis prompt
  buildTradingAnalysisPrompt(tradesData, timeRange) {
    const totalTrades = tradesData.length;
    const winningTrades = tradesData.filter(trade => trade.pnl > 0).length;
    const losingTrades = tradesData.filter(trade => trade.pnl < 0).length;
    const winRate = totalTrades > 0 ? (winningTrades / totalTrades * 100).toFixed(2) : 0;
    
    const totalPnL = tradesData.reduce((sum, trade) => sum + (trade.pnl || 0), 0);
    const avgPnL = totalTrades > 0 ? (totalPnL / totalTrades).toFixed(2) : 0;
    
    const symbolBreakdown = tradesData.reduce((acc, trade) => {
      acc[trade.symbol] = (acc[trade.symbol] || 0) + 1;
      return acc;
    }, {});

    return `Analyze the following trading performance data and provide comprehensive insights:

TRADING DATA SUMMARY:
- Total Trades: ${totalTrades}
- Time Range: ${timeRange}
- Win Rate: ${winRate}%
- Total P&L: $${totalPnL.toFixed(2)}
- Average P&L per Trade: $${avgPnL}
- Most Traded Symbols: ${Object.entries(symbolBreakdown)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 5)
    .map(([symbol, count]) => `${symbol} (${count})`)
    .join(', ')}

DETAILED TRADES DATA:
${JSON.stringify(tradesData, null, 2)}

Please provide:
1. Performance Analysis: Overall assessment of trading performance
2. Strengths: What's working well in the trading strategy
3. Areas for Improvement: Specific weaknesses and how to address them
4. Risk Management: Assessment of risk control and suggestions
5. Strategy Insights: Patterns in successful vs unsuccessful trades
6. Actionable Recommendations: Specific steps to improve performance

Format your response in a clear, structured manner with bullet points and actionable insights.`;
  }

  // Build pattern analysis prompt
  buildPatternAnalysisPrompt(tradesData, patternType) {
    return `Analyze the following trading data for specific patterns:

PATTERN ANALYSIS REQUEST: ${patternType.toUpperCase()}
TRADES DATA:
${JSON.stringify(tradesData, null, 2)}

Please identify and analyze:
1. Entry/Exit Timing Patterns
2. Position Sizing Patterns
3. Market Condition Patterns
4. Emotional Trading Patterns
5. Risk/Reward Patterns
6. Specific ${patternType} patterns if applicable

Provide insights on how these patterns affect performance and suggestions for optimization.`;
  }

  // Build recommendations prompt
  buildRecommendationsPrompt(tradesData, riskProfile) {
    return `Based on the following trading history, provide personalized recommendations for a ${riskProfile} risk profile trader:

TRADING HISTORY:
${JSON.stringify(tradesData, null, 2)}

RISK PROFILE: ${riskProfile.toUpperCase()}

Please provide:
1. Position Sizing Recommendations
2. Risk Management Strategies
3. Entry/Exit Strategy Improvements
4. Portfolio Diversification Suggestions
5. Emotional Management Techniques
6. Specific Action Items for Next 30 Days

Focus on practical, implementable advice that aligns with the ${riskProfile} risk tolerance.`;
  }

  // Build journal analysis prompt
  buildJournalAnalysisPrompt(journalsData) {
    return `Analyze the following trading journal entries for sentiment, patterns, and insights:

JOURNAL ENTRIES:
${JSON.stringify(journalsData, null, 2)}

Please provide:
1. Emotional State Analysis: Overall trader psychology and mindset
2. Learning Patterns: What lessons are being learned
3. Consistency Issues: Areas where journaling could improve
4. Positive Patterns: Good habits and practices
5. Sentiment Trends: How emotions affect trading decisions
6. Improvement Suggestions: How to enhance journal quality and effectiveness

Focus on psychological and behavioral insights that can improve trading performance.`;
  }

  // Call Gemini API
  async callGeminiAPI(prompt) {
    if (!this.apiKey) {
      throw new Error('Gemini API key not configured');
    }

    const url = `${this.baseUrl}/${this.model}:generateContent?key=${this.apiKey}`;
    
    const requestBody = {
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 2048,
      },
      safetySettings: [
        {
          category: "HARM_CATEGORY_HARASSMENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_HATE_SPEECH",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_DANGEROUS_CONTENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        }
      ]
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.candidates && data.candidates[0] && data.candidates[0].content) {
        return data.candidates[0].content.parts[0].text;
      } else {
        throw new Error('Invalid response format from Gemini API');
      }
    } catch (error) {
      console.error('❌ Gemini API call failed:', error);
      throw new Error(`Failed to call Gemini API: ${error.message}`);
    }
  }

  // Get API usage statistics (if available)
  async getUsageStats() {
    // This would require additional API endpoints from Google
    // For now, return basic info
    return {
      service: 'Gemini AI',
      model: this.model,
      enabled: this.isEnabled(),
      timestamp: new Date().toISOString()
    };
  }
}

// Create and export singleton instance
const geminiAIService = new GeminiAIService();
export default geminiAIService;
