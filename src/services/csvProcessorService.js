import { supabase } from '../supabase';
import Papa from 'papaparse';

// Function to get actual fill price from an order row
function getFillPrice(order) {
  return order['Fill Price'] || order['Stop Price'] || order['Limit Price'] || null;
}

// Function to convert UTC date to ISO string
function convertToISO(date) {
  if (!date) return null;
  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) return null;
  return dateObj.toISOString();
}

// Function to process trade data and insert into Supabase
export const csvProcessorService = {
  // Function to check what columns exist in the trades table
  async checkTableSchema() {
    try {
      // First try to get columns from existing data
      const { data, error } = await supabase
        .from('trades')
        .select('*')
        .limit(1);
      
      if (error) {
        console.error('❌ Error checking table schema:', error);
        return null;
      }
      
      // Get column names from the first row if data exists
      if (data && data.length > 0) {
        const columns = Object.keys(data[0]);
        console.log('📋 Available columns in trades table (from data):', columns);
        return columns;
      }
      
      // If no data exists, use a hardcoded list of expected columns
      // This ensures we can still insert data even when the table is empty
      const expectedColumns = [
        'id', 'user_id', 'trade_account_id', 'symbol', 'side', 
        'time_of_first_entry', 'avg_entry_price', 'total_entry_stock_amount',
        'time_of_last_exit', 'avg_exit_price', 'total_exit_stock_amount',
        'pnl', 'total_buy', 'total_sell', 'outcome', 'num_entries', 
        'num_exits', 'stop_loss', 'price_target', 'notes', 
        'trade_duration_minutes', 'pnl_percentage', 'created_at', 'updated_at'
      ];
      
      console.log('📋 Using expected columns (table is empty):', expectedColumns);
      return expectedColumns;
      
    } catch (error) {
      console.error('❌ Error checking table schema:', error);
      return null;
    }
  },

  async processAndInsertTrades(historyFile, positionsFile, userId, tradeAccountId, accountName) {
    try {
      console.log('🔄 Processing CSV files for user:', userId);
      
      // Check what columns actually exist in the trades table
      const availableColumns = await this.checkTableSchema();
      if (!availableColumns) {
        throw new Error('Could not determine table schema');
      }

      // Parse CSV files
      const historyData = await this.parseCSV(historyFile);
      const positionsData = await this.parseCSV(positionsFile);

      if (historyData.length === 0 || positionsData.length === 0) {
        throw new Error('One or both CSV files contain no valid data.');
      }

      console.log(`✅ Parsed CSV data: History (${historyData.length} rows), Positions (${positionsData.length} rows)`);
      
      // Debug: Log CSV column structure to help map SL/TP fields
      if (historyData.length > 0) {
        console.log('🔍 CSV History columns available:', Object.keys(historyData[0]));
        console.log('🔍 Sample History row:', historyData[0]);
        
        // Look for any columns that might contain SL/TP data
        const allColumns = Object.keys(historyData[0]);
        const slRelatedColumns = allColumns.filter(col => 
          col.toLowerCase().includes('stop') || 
          col.toLowerCase().includes('sl') || 
          col.toLowerCase().includes('loss')
        );
        const tpRelatedColumns = allColumns.filter(col => 
          col.toLowerCase().includes('take') || 
          col.toLowerCase().includes('tp') || 
          col.toLowerCase().includes('profit') || 
          col.toLowerCase().includes('target')
        );
        
        console.log('🎯 Potential Stop Loss columns:', slRelatedColumns);
        console.log('🎯 Potential Take Profit columns:', tpRelatedColumns);
      }
      if (positionsData.length > 0) {
        console.log('🔍 CSV Positions columns available:', Object.keys(positionsData[0]));
        console.log('🔍 Sample Positions row:', positionsData[0]);
        
        // Look for any columns that might contain SL/TP data in positions
        const allColumns = Object.keys(positionsData[0]);
        const slRelatedColumns = allColumns.filter(col => 
          col.toLowerCase().includes('stop') || 
          col.toLowerCase().includes('sl') || 
          col.toLowerCase().includes('loss')
        );
        const tpRelatedColumns = allColumns.filter(col => 
          col.toLowerCase().includes('take') || 
          col.toLowerCase().includes('tp') || 
          col.toLowerCase().includes('profit') || 
          col.toLowerCase().includes('target')
        );
        
        console.log('🎯 Potential Stop Loss columns in Positions:', slRelatedColumns);
        console.log('🎯 Potential Take Profit columns in Positions:', tpRelatedColumns);
      }

      // Process trades
      const tradeSummary = this.processTradeLogic(historyData);
      console.log(`✅ Processed ${tradeSummary.length} trades`);

      // Insert trades into Supabase
      const insertedTrades = [];
      for (const trade of tradeSummary) {
        const symbol = trade.Symbol;
        const side = trade.Side;
        const entryOrders = trade.entry_orders;
        const exitOrders = trade.exit_orders;

        if (entryOrders.length === 0 || exitOrders.length === 0) continue;

        const firstEntryTime = new Date(
          Math.min(...entryOrders.map((o) => new Date(o['Closing Time'])))
        );
        const lastExitTime = new Date(
          Math.max(...exitOrders.map((o) => new Date(o['Closing Time'])))
        );

        const totalEntryQty = entryOrders.reduce((acc, o) => acc + o['Qty'], 0);
        const avgEntryPrice =
          entryOrders.reduce((acc, o) => acc + getFillPrice(o) * o['Qty'], 0) / totalEntryQty;

        const totalExitQty = exitOrders.reduce((acc, o) => acc + o['Qty'], 0);
        const avgExitPrice =
          exitOrders.reduce((acc, o) => acc + getFillPrice(o) * o['Qty'], 0) / totalExitQty;

        const totalBuy = totalEntryQty * avgEntryPrice;
        const totalSell = totalExitQty * avgExitPrice;
        const pnl = side === 'Buy' ? totalSell - totalBuy : totalBuy - totalSell;

        // Calculate trade duration in minutes
        const tradeDurationMinutes = Math.round((lastExitTime - firstEntryTime) / (1000 * 60));

        // Calculate PNL percentage
        const pnlPercentage = totalBuy > 0 ? (pnl / totalBuy) * 100 : 0;

        // Calculate risk-reward ratio (simplified)
        const riskRewardRatio = pnl < 0 ? Math.abs(pnl / (totalBuy * 0.01)) : null;

        // Prepare the data to insert - only use columns that exist
        const tradeData = {};
        
        // Only add fields that exist in the table with proper data types
        if (availableColumns.includes('user_id')) tradeData.user_id = userId;
        
        // Handle trade account - check if we need ID or name
        if (availableColumns.includes('trade_account_id')) {
          tradeData.trade_account_id = tradeAccountId;
          console.log('✅ Using trade_account_id:', tradeAccountId);
        } else if (availableColumns.includes('trade_account')) {
          // If trade_account column exists, use the account name
          tradeData.trade_account = accountName;
          console.log('✅ Using trade_account name:', accountName);
        }
        
        if (availableColumns.includes('symbol')) tradeData.symbol = symbol;
        if (availableColumns.includes('side')) tradeData.side = side;
        if (availableColumns.includes('time_of_first_entry')) tradeData.time_of_first_entry = convertToISO(firstEntryTime);
        if (availableColumns.includes('avg_entry_price')) tradeData.avg_entry_price = Number(avgEntryPrice);
        if (availableColumns.includes('total_entry_stock_amount')) tradeData.total_entry_stock_amount = Number(totalEntryQty);
        if (availableColumns.includes('time_of_last_exit')) tradeData.time_of_last_exit = convertToISO(lastExitTime);
        if (availableColumns.includes('avg_exit_price')) tradeData.avg_exit_price = Number(avgExitPrice);
        if (availableColumns.includes('total_exit_stock_amount')) tradeData.total_exit_stock_amount = Number(totalExitQty);
        if (availableColumns.includes('pnl')) tradeData.pnl = Number(pnl);
        
        // Add additional fields if they exist
        if (availableColumns.includes('total_buy')) tradeData.total_buy = Number(totalBuy);
        if (availableColumns.includes('total_sell')) tradeData.total_sell = Number(totalSell);
        if (availableColumns.includes('outcome')) tradeData.outcome = pnl >= 0 ? 'Profit' : 'Loss';
        if (availableColumns.includes('num_entries')) tradeData.num_entries = Number(entryOrders.length);
        if (availableColumns.includes('num_exits')) tradeData.num_exits = Number(exitOrders.length);
        if (availableColumns.includes('trade_duration_minutes')) tradeData.trade_duration_minutes = tradeDurationMinutes;
        if (availableColumns.includes('pnl_percentage')) tradeData.pnl_percentage = Number(pnlPercentage);
        
        // Add Stop Loss and Take Profit fields if they exist (using stable GitHub version logic)
        if (availableColumns.includes('stop_loss')) {
          // Extract Stop Loss using the same logic as stable GitHub version
          // Look for Stop type orders with OPPOSITE side during trade period
          const oppositeSide = side === 'Buy' ? 'Sell' : 'Buy';
          
          // Get all orders during the trade period for this symbol
          const tradeHistory = historyData.filter(
            (o) =>
              o['Symbol'] === symbol &&
              new Date(o['Placing Time'] || o['Closing Time']) >= firstEntryTime &&
              new Date(o['Closing Time']) <= lastExitTime
          );
          
          // Find Stop orders with opposite side
          const stopOrders = tradeHistory.filter(
            (o) => o['Side'] === oppositeSide && o['Type'] === 'Stop'
          );
          
          if (stopOrders.length > 0) {
            const lastStopOrder = stopOrders[stopOrders.length - 1];
            const slValue = lastStopOrder['Stop Price'] || lastStopOrder['Limit Price'];
            if (slValue) {
              tradeData.stop_loss = Number(slValue);
              console.log('✅ Found Stop Loss:', slValue, 'from Stop order:', lastStopOrder);
            }
          } else {
            console.log('❌ No Stop Loss found - no Stop orders with opposite side during trade period');
          }
        }
        
        if (availableColumns.includes('price_target')) {
          // Extract Take Profit using the same logic as stable GitHub version
          // Look for Limit type orders with OPPOSITE side during trade period
          const oppositeSide = side === 'Buy' ? 'Sell' : 'Buy';
          
          // Get all orders during the trade period for this symbol (reuse from above)
          const tradeHistory = historyData.filter(
            (o) =>
              o['Symbol'] === symbol &&
              new Date(o['Placing Time'] || o['Closing Time']) >= firstEntryTime &&
              new Date(o['Closing Time']) <= lastExitTime
          );
          
          // Find Limit orders with opposite side
          const limitOrders = tradeHistory.filter(
            (o) => o['Side'] === oppositeSide && o['Type'] === 'Limit'
          );
          
          if (limitOrders.length > 0) {
            const lastLimitOrder = limitOrders[limitOrders.length - 1];
            const tpValue = lastLimitOrder['Limit Price'] || lastLimitOrder['Stop Price'];
            if (tpValue) {
              tradeData.price_target = Number(tpValue);
              console.log('✅ Found Take Profit:', tpValue, 'from Limit order:', lastLimitOrder);
            }
          } else {
            console.log('❌ No Take Profit found - no Limit orders with opposite side during trade period');
          }
        }
        
        // Add notes field if it exists
        if (availableColumns.includes('notes')) {
          tradeData.notes = `Processed from CSV - Entry: ${entryOrders.length} orders, Exit: ${exitOrders.length} orders`;
        }
        
        // Debug: Log data types to ensure proper conversion
        console.log('🔍 Data type check:', {
          totalEntryQty: { value: totalEntryQty, type: typeof totalEntryQty },
          totalExitQty: { value: totalExitQty, type: typeof totalExitQty },
          avgEntryPrice: { value: avgEntryPrice, type: typeof avgEntryPrice },
          avgExitPrice: { value: avgExitPrice, type: typeof avgExitPrice },
          pnl: { value: pnl, type: typeof pnl }
        });
        
        console.log('📊 Attempting to insert trade data:', tradeData);
        console.log('📋 Available columns:', availableColumns);
        
        // Insert into Supabase - using only columns that exist
        const { data: insertedTrade, error } = await supabase
          .from('trades')
          .insert([tradeData])
          .select()
          .single();

        if (error) {
          console.error('❌ Error inserting trade:', error);
          throw new Error(`Failed to insert trade: ${error.message}`);
        }

        insertedTrades.push(insertedTrade);
      }

      console.log(`✅ Successfully inserted ${insertedTrades.length} trades into Supabase`);
      return { data: insertedTrades, error: null };

    } catch (error) {
      console.error('❌ Error processing trades:', error);
      return { data: null, error: error.message };
    }
  },

  // Parse CSV file content
  async parseCSV(file) {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.errors.length > 0) {
            reject(new Error(`CSV parsing errors: ${results.errors.map(e => e.message).join(', ')}`));
          } else {
            resolve(results.data);
          }
        },
        error: (error) => {
          reject(new Error(`CSV parsing failed: ${error.message}`));
        }
      });
    });
  },

  // Process trade logic (same as backend)
  processTradeLogic(historyData) {
    const tradeSummary = [];
    const symbols = [...new Set(historyData.map((item) => item['Symbol']))];

    symbols.forEach((symbol) => {
      let symbolHistory = historyData
        .filter((item) => item['Symbol'] === symbol)
        .sort((a, b) => new Date(a['Closing Time']) - new Date(b['Closing Time']));

      let positionQty = 0;
      let currentTrade = null;

      symbolHistory.forEach((order) => {
        if (order['Status'] !== 'Filled') return;

        const side = order['Side'];
        const qty = order['Qty'];
        const qtySigned = side === 'Buy' ? qty : -qty;

        if (positionQty === 0) {
          positionQty = qtySigned;
          currentTrade = {
            Symbol: symbol,
            Side: side,
            entry_orders: [order],
            exit_orders: [],
          };
        } else {
          if (positionQty * qtySigned > 0) {
            positionQty += qtySigned;
            currentTrade.entry_orders.push(order);
          } else {
            if (Math.abs(qtySigned) < Math.abs(positionQty)) {
              positionQty += qtySigned;
              currentTrade.exit_orders.push(order);
            } else {
              // Position closed, finalize trade
              currentTrade.exit_orders.push(order);
              tradeSummary.push(currentTrade);

              // Start new trade if there's remaining position
              const remainingQty = positionQty + qtySigned;
              if (remainingQty !== 0) {
                positionQty = remainingQty;
                currentTrade = {
                  Symbol: symbol,
                  Side: remainingQty > 0 ? 'Buy' : 'Sell',
                  entry_orders: [order],
                  exit_orders: [],
                };
              } else {
                positionQty = 0;
                currentTrade = null;
              }
            }
          }
        }
      });

      // Add final trade if position is still open
      if (currentTrade && currentTrade.entry_orders.length > 0) {
        tradeSummary.push(currentTrade);
      }
    });

    return tradeSummary;
  }
};