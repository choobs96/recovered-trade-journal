import React, { useState, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import Papa from 'papaparse';
import { supabase } from '../supabase';
import { uploadService, tradeAccountService, profileService } from '../services/supabaseService';

export default function FileUpload({ onUploadClose, onUploadSuccess }) {
  const [files, setFiles] = useState([]);
  const [selectedLabels, setSelectedLabels] = useState({});
  const [uploadStatus, setUploadStatus] = useState(null);
  const [tradeAccounts, setTradeAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [newAccount, setNewAccount] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [fileValidation, setFileValidation] = useState({});
  const [showValidationHelp, setShowValidationHelp] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);

  useEffect(() => {
    fetchTradeAccounts();
    fetchUploadedFiles();
  }, []);

  // Fetch trade accounts from Supabase
  const fetchTradeAccounts = async () => {
    try {
      const { data, error } = await tradeAccountService.getTradeAccounts();
      if (error) {
        console.error('❌ Error fetching trade accounts:', error);
        return;
      }
      console.log('📋 Fetched trade accounts:', data);
      setTradeAccounts(data || []);
    } catch (error) {
      console.error('❌ Error fetching trade accounts:', error);
    }
  };

  // Fetch uploaded files from Supabase Storage
  const fetchUploadedFiles = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: files, error } = await supabase.storage
        .from('csv-uploads')
        .list(user.id + '/');

      if (error) {
        console.error('❌ Error fetching uploaded files:', error);
        return;
      }

      console.log('📁 Fetched uploaded files:', files);
      setUploadedFiles(files || []);
    } catch (error) {
      console.error('❌ Error fetching uploaded files:', error);
    }
  };

  // Validate CSV file structure
  const validateCSVFile = async (file, expectedType) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const csvContent = e.target.result;
          const lines = csvContent.split('\n');
          const headers = lines[0]?.split(',').map(h => h.trim().replace(/"/g, ''));
          
          if (!headers || headers.length === 0) {
            resolve({ isValid: false, message: 'File appears to be empty or invalid CSV' });
            return;
          }

          // Define required columns for each file type
          const requiredColumns = {
            'History.csv': ['Symbol', 'Side', 'Qty', 'Status'],
            'Positions.csv': ['Time', 'Text'] // Positions.csv needs Time and Text columns
          };

          const missingColumns = requiredColumns[expectedType]?.filter(col => 
            !headers.some(header => 
              header.toLowerCase().includes(col.toLowerCase()) ||
              header.toLowerCase().includes(col.toLowerCase().replace(' ', ''))
            )
          ) || [];

          if (missingColumns.length > 0) {
            resolve({ 
              isValid: false, 
              message: `Missing required columns: ${missingColumns.join(', ')}`,
              headers: headers,
              expectedColumns: requiredColumns[expectedType]
            });
          } else {
            resolve({ 
              isValid: true, 
              message: `✅ Valid ${expectedType} file`,
              headers: headers
            });
          }
        } catch (error) {
          resolve({ isValid: false, message: 'Error reading CSV file' });
        }
      };
      reader.readAsText(file);
    });
  };

  // Handle file drop
  const { getRootProps, getInputProps } = useDropzone({
    onDrop: async (acceptedFiles) => {
      if (files.length + acceptedFiles.length > 2) {
        alert('⚠️ You can only upload up to 2 files.');
        return;
      }

      const validFiles = acceptedFiles.filter((file) => file.type === 'text/csv');
      if (validFiles.length !== acceptedFiles.length) {
        alert('⚠️ Only CSV files are allowed.');
        return;
      }

      const newFiles = validFiles.filter(
        (file) => !files.some((existingFile) => existingFile.name === file.name)
      );

      // Validate each new file
      for (const file of newFiles) {
        const validation = await validateCSVFile(file, 'History.csv'); // Default validation
        setFileValidation(prev => ({
          ...prev,
          [file.name]: validation
        }));
      }

      setFiles((prevFiles) => [...prevFiles, ...newFiles]);
    },
    accept: '.csv',
  });

  // Handle label selection with validation
  const handleLabelChange = async (fileName, label) => {
    if (!label) {
      setSelectedLabels((prevLabels) => {
        const newLabels = { ...prevLabels };
        delete newLabels[fileName];
        return newLabels;
      });
      setFileValidation(prev => {
        const newValidation = { ...prev };
        delete newValidation[fileName];
        return newValidation;
      });
      return;
    }

    // Validate file against the selected label
    const file = files.find(f => f.name === fileName);
    if (file) {
      const validation = await validateCSVFile(file, label);
      setFileValidation(prev => ({
        ...prev,
        [fileName]: validation
      }));
    }

    setSelectedLabels((prevLabels) => ({
      ...prevLabels,
      [fileName]: label,
    }));
  };

  // Handle trade account selection
  const handleAccountChange = (e) => {
    const value = e.target.value;
    console.log('🔄 Account selection changed to:', value);
    if (value === 'new') {
      setNewAccount('');
      setSelectedAccount('new');
    } else {
      setNewAccount('');
      setSelectedAccount(value);
    }
  };

  // Handle new trade account input
  const handleNewAccountChange = (e) => {
    setNewAccount(e.target.value);
  };

  // Check if all files are properly labeled and validated
  const canUpload = () => {
    if (files.length !== 2) return false;
    
    const labels = Object.values(selectedLabels);
    if (!labels.includes('History.csv') || !labels.includes('Positions.csv')) return false;
    
    // Check if all labeled files are valid
    for (const fileName in selectedLabels) {
      const validation = fileValidation[fileName];
      if (!validation || !validation.isValid) return false;
    }
    
    // Check if trade account is selected or new account name is entered
    if (!selectedAccount && !newAccount.trim()) return false;
    
    return true;
  };

  // Handle file upload to Supabase
  const handleFileUpload = async (e) => {
    e.preventDefault();

    if (!canUpload()) {
      alert('⚠️ Please ensure all files are properly labeled and valid before uploading.');
      return;
    }

    const tradeAccountToUse = newAccount.trim() || selectedAccount;
    if (!tradeAccountToUse) {
      alert('⚠️ Please select or enter a trade account.');
      return;
    }

    setIsUploading(true);
    
    // Add timeout to prevent infinite processing
    const uploadTimeout = setTimeout(() => {
      console.log('⚠️ Upload timeout - forcing reset');
      setIsUploading(false);
      setUploadStatus({
        success: false,
        message: 'Upload timed out. Please try again.',
      });
    }, 30000); // 30 second timeout

    try {
      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        alert('❌ Please log in to upload files.');
        setIsUploading(false);
        return;
      }

      // Ensure user profile exists before creating trade account
      console.log('🔍 Ensuring user profile exists for user:', user.id);
      const { data: profile, error: profileError } = await profileService.createOrGetProfile(user.id, user.email);
      if (profileError) {
        console.error('❌ Error ensuring profile exists:', profileError);
        throw new Error(`Failed to ensure user profile exists: ${profileError.message}`);
      }
      console.log('✅ User profile confirmed:', profile);

      // Get or create trade account and store the ID for later use
      let tradeAccountId;
      if (newAccount.trim()) {
        // Create new account
        console.log('🔄 Creating new trade account:', { name: newAccount.trim(), user_id: user.id });
        const { data: newAccountData, error: accountError } = await tradeAccountService.createTradeAccount({
          user_id: user.id,
          account_name: newAccount.trim(),
          account_type: 'paper'
        });
        
        if (accountError) {
          throw new Error(`Failed to create trade account: ${accountError.message}`);
        }
        
        tradeAccountId = newAccountData[0].id;
        console.log('✅ Created new account:', { name: newAccount.trim(), id: tradeAccountId });
        
        // Refresh the trade accounts list to include the new account
        await fetchTradeAccounts();
      } else {
        // Use existing account
        const existingAccount = tradeAccounts.find(acc => acc.account_name === selectedAccount);
        if (!existingAccount) {
          throw new Error(`Selected trade account '${selectedAccount}' not found. Available accounts: ${tradeAccounts.map(acc => acc.account_name).join(', ')}`);
        }
        
        tradeAccountId = existingAccount.id;
        console.log('✅ Using existing account:', { name: selectedAccount, id: tradeAccountId });
      }

      // Process CSV files
      const historyFile = files.find(f => selectedLabels[f.name] === 'History.csv');
      const positionsFile = files.find(f => selectedLabels[f.name] === 'Positions.csv');

      console.log('🔍 File Debug:');
      console.log('📁 All files:', files.map(f => ({ name: f.name, size: f.size, type: f.type })));
      console.log('🏷️ Selected labels:', selectedLabels);
      console.log('📊 History file found:', historyFile ? { name: historyFile.name, size: historyFile.size } : 'NOT FOUND');
      console.log('📊 Positions file found:', positionsFile ? { name: positionsFile.name, size: positionsFile.size } : 'NOT FOUND');

      if (!historyFile || !positionsFile) {
        throw new Error('Both History.csv and Positions.csv files are required');
      }

      // Upload files to Supabase Storage first
      console.log('📤 Uploading files to Supabase Storage...');
      
      const uploadFileToStorage = async (file, label) => {
        try {
          const fileName = `${user.id}/${Date.now()}_${file.name}`;
          console.log(`🔄 Attempting to upload ${file.name} to storage bucket 'csv-uploads'...`);
          
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('csv-uploads')
            .upload(fileName, file, {
              cacheControl: '3600',
              upsert: false
            });
          
          if (uploadError) {
            console.error(`❌ Storage upload failed for ${file.name}:`, uploadError);
            throw new Error(`Failed to upload ${file.name} to storage: ${uploadError.message}`);
          }
          
          console.log(`✅ Successfully uploaded ${file.name} to storage:`, uploadData.path);
          return uploadData.path;
        } catch (error) {
          console.error(`❌ Error in uploadFileToStorage for ${file.name}:`, error);
          throw error;
        }
      };

      // Try to upload to storage first, fallback to direct processing if storage fails
      let useStorage = true;
      let historyFilePath, positionsFilePath;
      
      try {
        console.log('🔄 Attempting to upload files to Supabase Storage...');
        
        // Upload both files to storage
        [historyFilePath, positionsFilePath] = await Promise.all([
          uploadFileToStorage(historyFile, 'History.csv'),
          uploadFileToStorage(positionsFile, 'Positions.csv')
        ]);

        console.log('✅ Files uploaded to storage:', { historyFilePath, positionsFilePath });
      } catch (storageError) {
        console.warn('⚠️ Storage upload failed, falling back to direct file processing:', storageError.message);
        useStorage = false;
      }

      // Process CSV files - either from storage or directly
      let historyData, positionsData;
      
      if (useStorage) {
        // Process from storage
        const processFileFromStorage = (filePath, fileName) => {
          return new Promise((resolve, reject) => {
            console.log(`🔍 Processing file from storage: ${fileName}`);
            
            // Download file from storage and parse
            supabase.storage
              .from('csv-uploads')
              .download(filePath)
              .then(({ data, error }) => {
                if (error) {
                  reject(new Error(`Failed to download ${fileName}: ${error.message}`));
                  return;
                }
                
                Papa.parse(data, {
                  header: true,
                  skipEmptyLines: true,
                  complete: (results) => {
                    console.log(`📊 Parse results for ${fileName}:`, results);
                    if (results.errors.length > 0) {
                      console.error(`❌ Parse errors for ${fileName}:`, results.errors);
                      reject(new Error(`Error parsing ${fileName}: ${results.errors[0].message}`));
                    } else {
                      console.log(`✅ Successfully parsed ${fileName}, ${results.data.length} rows`);
                      resolve(results.data);
                    }
                  },
                  error: (error) => {
                    console.error(`❌ Parse error for ${fileName}:`, error);
                    reject(new Error(`Failed to parse ${fileName}: ${error.message}`));
                  }
                });
              });
          });
        };

        // Process both files from storage
        [historyData, positionsData] = await Promise.all([
          processFileFromStorage(historyFilePath, 'History.csv'),
          processFileFromStorage(positionsFilePath, 'Positions.csv')
        ]);
      } else {
        // Fallback: Process files directly (like the original working version)
        console.log('🔄 Processing files directly (storage fallback)...');
        
        const processFileDirectly = (file) => {
          return new Promise((resolve, reject) => {
            console.log(`🔍 Processing file directly: ${file.name}`);
            Papa.parse(file, {
              header: true,
              skipEmptyLines: true,
              dynamicTyping: false, // Keep as strings first, we'll convert manually
              complete: (results) => {
                console.log(`📊 Parse results for ${file.name}:`, results);
                if (results.errors.length > 0) {
                  console.error(`❌ Parse errors for ${file.name}:`, results.errors);
                  reject(new Error(`Error parsing ${file.name}: ${results.errors[0].message}`));
                } else {
                  console.log(`✅ Successfully parsed ${file.name}, ${results.data.length} rows`);
                  resolve(results.data);
                }
              },
              error: (error) => {
                console.error(`❌ Parse error for ${file.name}:`, error);
                reject(new Error(`Failed to parse ${file.name}: ${error.message}`));
              }
            });
          });
        };

        // Process both files directly
        [historyData, positionsData] = await Promise.all([
          processFileDirectly(historyFile),
          processFileDirectly(positionsFile)
        ]);
      }

      console.log('🔍 CSV Data Debug:');
      console.log('📊 History.csv columns:', historyData.length > 0 ? Object.keys(historyData[0]) : 'No data');
      console.log('📊 History.csv first row:', historyData.length > 0 ? historyData[0] : 'No data');
      console.log('📊 History.csv total rows:', historyData.length);
      
      // Enhanced CSV Data Type Detection and Validation
      const detectAndValidateCSVData = (data, fileName) => {
        if (!data || data.length === 0) return data;
        
        console.log(`🔍 Validating data types for ${fileName}...`);
        
        // Define known numeric column patterns
        const numericColumns = [
          // Price fields
          'price', 'Price', 'PRICE', 'fill_price', 'Fill Price', 'stop_price', 'Stop Price', 
          'limit_price', 'Limit Price', 'avg_price', 'Avg Price',
          
          // Quantity fields
          'qty', 'Qty', 'QTY', 'quantity', 'Quantity', 'QUANTITY', 'amount', 'Amount', 'AMOUNT',
          'stock_amount', 'Stock Amount', 'total_amount', 'Total Amount',
          
          // Financial fields
          'pnl', 'PnL', 'PNL', 'profit_loss', 'Profit Loss', 'buy', 'Buy', 'BUY', 'sell', 'Sell', 'SELL',
          'total_buy', 'Total Buy', 'total_sell', 'Total Sell', 'cost', 'Cost', 'COST',
          
          // Trade-specific fields
          'entry_price', 'Entry Price', 'exit_price', 'Exit Price', 'stop_loss', 'Stop Loss',
          'price_target', 'Price Target', 'target_price', 'Target Price'
        ];
        
        // Create a map for faster lookup
        const numericColumnMap = new Set(numericColumns);
        
        return data.map((row, index) => {
          const validatedRow = {};
          
          Object.keys(row).forEach(key => {
            const value = row[key];
            
            // Skip empty values
            if (value === null || value === undefined || value === '') {
              validatedRow[key] = null;
              return;
            }
            
            // Check if this column should be numeric
            const shouldBeNumeric = numericColumns.some(pattern => 
              key.includes(pattern) || key.toLowerCase().includes(pattern.toLowerCase())
            );
            
            if (shouldBeNumeric) {
              // Clean the value (remove commas, spaces, currency symbols)
              let cleanValue = String(value).replace(/[,\s$€£¥₹]/g, '');
              
              // Handle negative values in parentheses (accounting format)
              if (cleanValue.includes('(') && cleanValue.includes(')')) {
                cleanValue = '-' + cleanValue.replace(/[()]/g, '');
              }
              
              const numValue = Number(cleanValue);
              
              if (isNaN(numValue)) {
                console.warn(`⚠️ Row ${index + 1}, ${key}: Invalid number "${value}" (cleaned: "${cleanValue}"), setting to 0`);
                validatedRow[key] = 0;
              } else {
                // Apply appropriate precision and limits based on field type
                let finalValue = numValue;
                
                if (key.toLowerCase().includes('price')) {
                  finalValue = Math.round(numValue * 1000000) / 1000000; // 6 decimal places
                  if (Math.abs(finalValue) > 1000000) { // Max 1M
                    console.warn(`⚠️ Row ${index + 1}, ${key}: Price ${finalValue} too large, capping to ${finalValue > 0 ? 1000000 : -1000000}`);
                    finalValue = finalValue > 0 ? 1000000 : -1000000;
                  }
                } else if (key.toLowerCase().includes('qty') || key.toLowerCase().includes('amount')) {
                  finalValue = Math.round(numValue * 100) / 100; // 2 decimal places
                  if (Math.abs(finalValue) > 1000000000) { // Max 1B
                    console.warn(`⚠️ Row ${index + 1}, ${key}: Amount ${finalValue} too large, capping to ${finalValue > 0 ? 1000000000 : -1000000000}`);
                    finalValue = finalValue > 0 ? 1000000000 : -1000000000;
                  }
                } else if (key.toLowerCase().includes('pnl') || key.toLowerCase().includes('buy') || key.toLowerCase().includes('sell')) {
                  finalValue = Math.round(numValue * 100) / 100; // 2 decimal places
                  if (Math.abs(finalValue) > 1000000000000) { // Max 1T
                    console.warn(`⚠️ Row ${index + 1}, ${key}: Value ${finalValue} too large, capping to ${finalValue > 0 ? 1000000000000 : -1000000000000}`);
                    finalValue = finalValue > 0 ? 1000000000000 : -1000000000000;
                  }
                }
                
                validatedRow[key] = finalValue;
                console.log(`✅ Row ${index + 1}, ${key}: Converted "${value}" → ${finalValue} (${typeof finalValue})`);
              }
            } else {
              // Keep non-numeric values as-is
              validatedRow[key] = value;
            }
          });
          
          return validatedRow;
        });
      };
      
      // Validate CSV data before processing
      historyData = detectAndValidateCSVData(historyData, 'History.csv');
      positionsData = detectAndValidateCSVData(positionsData, 'Positions.csv');
      
      // Debug: Show data types after conversion
      if (historyData.length > 0) {
        console.log('🔍 Data types after conversion (first row):');
        Object.keys(historyData[0]).forEach(key => {
          const value = historyData[0][key];
          console.log(`  ${key}: ${value} (${typeof value})`);
        });
      }
      
      // Debug: Show all available columns from the first few rows
      if (historyData.length > 0) {
        console.log('🔍 All available columns in History.csv:');
        for (let i = 0; i < Math.min(3, historyData.length); i++) {
          console.log(`Row ${i + 1}:`, historyData[i]);
        }
        
        // Show ALL column names found
        const allColumns = Object.keys(historyData[0]);
        console.log('🔍 ALL COLUMNS FOUND:', allColumns);
        console.log('🔍 Column names (case-sensitive):', allColumns.map(col => `"${col}"`));
        
        // Check if we have any of the expected columns
        const expectedColumns = ['Symbol', 'Side', 'Time', 'Price', 'Quantity', 'Qty', 'Entry', 'Exit', 'Close'];
        const foundColumns = expectedColumns.filter(expected => 
          allColumns.some(col => col.toLowerCase().includes(expected.toLowerCase()))
        );
        console.log('🔍 Expected columns found:', foundColumns);
        console.log('🔍 Missing expected columns:', expectedColumns.filter(col => 
          !allColumns.some(found => found.toLowerCase().includes(col.toLowerCase()))
        ));
      }

      // Process trades from CSV data - IMPLEMENTING STABLE VERSION LOGIC
      const tradeSummary = [];
      
      // Function to get actual fill price from an order row
      const getFillPrice = (order) => {
        return order['Fill Price'] || order['Stop Price'] || order['Limit Price'] || null;
      };
      
      // Function to convert UTC date to Singapore Time (SGT)
      const convertToSGT = (date) => {
        if (!date) return null;
        const dateObj = new Date(date);
        if (isNaN(dateObj.getTime())) return null; // Ensure valid date

        const offsetSGT = 8 * 60; // Singapore Time is UTC +8 hours
        dateObj.setMinutes(dateObj.getMinutes() + offsetSGT);
        return dateObj.toISOString().replace('T', ' ').split('.')[0]; // Format: 'YYYY-MM-DD HH:mm:ss'
      };
      
      // Process each symbol's trade history - STABLE VERSION LOGIC
      const processTradeLogic = () => {
        const symbols = [...new Set(historyData.map((item) => item['Symbol']))];
        console.log('🔍 Found symbols:', symbols);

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
                   currentTrade.exit_orders.push(order);
                   tradeSummary.push(currentTrade);

                   positionQty = qtySigned + positionQty;
                   const newSide = positionQty > 0 ? 'Buy' : 'Sell';
                   currentTrade = {
                     Symbol: symbol,
                     Side: newSide,
                     entry_orders: [
                       { ...order, Qty: Math.abs(qtySigned) - Math.abs(positionQty), Side: newSide },
                     ],
                     exit_orders: [],
                   };
                 }
              }
            }
          });

          // Add final trade if position is still open
          if (currentTrade && currentTrade.entry_orders.length > 0) {
            tradeSummary.push(currentTrade);
          }
        });
      };

      processTradeLogic();
      console.log(`✅ Processed ${tradeSummary.length} trades using stable version logic`);

      // Convert trade summary to Supabase format
      const completeTrades = [];
      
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
        const outcome = pnl > 0 ? 'Profit' : 'Loss';

        // Additional Columns
        const numEntries = entryOrders.length;
        const numExits = exitOrders.length;

        let stopLossVal = null;
        let priceTargetVal = null;

        const tradeHistory = historyData.filter(
          (o) =>
            o['Symbol'] === symbol &&
            new Date(o['Placing Time']) >= firstEntryTime &&
            new Date(o['Closing Time']) <= lastExitTime
        );

        const oppositeSide = side === 'Buy' ? 'Sell' : 'Buy';

        const stopOrders = tradeHistory.filter(
          (o) => o['Side'] === oppositeSide && o['Type'] === 'Stop'
        );
        if (stopOrders.length > 0) {
          stopLossVal =
            stopOrders[stopOrders.length - 1]['Stop Price'] ||
            stopOrders[stopOrders.length - 1]['Limit Price'];
        }

        const limitOrders = tradeHistory.filter(
          (o) => o['Side'] === oppositeSide && o['Type'] === 'Limit'
        );
        if (limitOrders.length > 0) {
          priceTargetVal =
            limitOrders[limitOrders.length - 1]['Limit Price'] ||
            limitOrders[limitOrders.length - 1]['Stop Price'];
        }

        // Data validation and type conversion function
        const validateAndConvertNumeric = (value, fieldName, maxValue = Number.MAX_SAFE_INTEGER) => {
          if (value === null || value === undefined || isNaN(value)) {
            console.warn(`⚠️ Invalid ${fieldName}: ${value}, setting to 0`);
            return 0;
          }
          
          // Convert to number and check for overflow
          const numValue = Number(value);
          
          if (numValue > maxValue) {
            console.warn(`⚠️ ${fieldName} overflow: ${numValue} > ${maxValue}, capping to ${maxValue}`);
            return maxValue;
          }
          
          if (numValue < -maxValue) {
            console.warn(`⚠️ ${fieldName} underflow: ${numValue} < -${maxValue}, capping to -${maxValue}`);
            return -maxValue;
          }
          
          // Round to reasonable precision for financial data
          if (fieldName.includes('price')) {
            return Math.round(numValue * 1000000) / 1000000; // 6 decimal places
          }
          if (fieldName.includes('amount') || fieldName.includes('qty')) {
            return Math.round(numValue * 100) / 100; // 2 decimal places
          }
          if (fieldName.includes('pnl') || fieldName.includes('buy') || fieldName.includes('sell')) {
            return Math.round(numValue * 100) / 100; // 2 decimal places
          }
          
          return numValue;
        };

        // Convert to Supabase format with data validation
        const completeTrade = {
          user_id: user.id,
          trade_account_id: tradeAccountId,
          symbol: symbol,
          side: side,
          time_of_first_entry: firstEntryTime.toISOString(),
          avg_entry_price: validateAndConvertNumeric(avgEntryPrice, 'avg_entry_price', 1000000), // Max 1M
          total_entry_stock_amount: validateAndConvertNumeric(totalEntryQty, 'total_entry_stock_amount', 1000000000), // Max 1B
          time_of_last_exit: lastExitTime.toISOString(),
          avg_exit_price: validateAndConvertNumeric(avgExitPrice, 'avg_exit_price', 1000000), // Max 1M
          total_exit_stock_amount: validateAndConvertNumeric(totalExitQty, 'total_exit_stock_amount', 1000000000), // Max 1B
          total_buy: validateAndConvertNumeric(totalBuy, 'total_buy', 1000000000000), // Max 1T
          total_sell: validateAndConvertNumeric(totalSell, 'total_sell', 1000000000000), // Max 1T
          pnl: validateAndConvertNumeric(pnl, 'pnl', 1000000000000), // Max 1T
          outcome: outcome,
          num_entries: numEntries,
          num_exits: numExits,
          stop_loss: validateAndConvertNumeric(stopLossVal, 'stop_loss', 1000000), // Max 1M
          price_target: validateAndConvertNumeric(priceTargetVal, 'price_target', 1000000), // Max 1M
          notes: `Processed: ${numEntries} entries, ${numExits} exits`
        };

        completeTrades.push(completeTrade);
        console.log(`✅ Created trade: ${symbol} ${side} ${totalEntryQty} @ ${avgEntryPrice.toFixed(2)} → ${avgExitPrice.toFixed(2)} (PNL: ${pnl.toFixed(2)})`);
      }

      // Summary of processing
      console.log('📊 Processing Summary:');
      console.log(`📁 Total rows in History.csv: ${historyData.length}`);
      console.log(`📝 Trade summary created: ${tradeSummary.length}`);
      console.log(`✅ Complete trades for Supabase: ${completeTrades.length}`);
      
      if (completeTrades.length === 0 && historyData.length > 0) {
        console.log('🔍 Sample of what was found in first row:');
        console.log('Available columns:', Object.keys(historyData[0]));
        console.log('First row data:', historyData[0]);
      }

      // Insert complete trades into Supabase
      if (completeTrades.length > 0) {
        const { error: insertError } = await supabase
          .from('trades')
          .insert(completeTrades);
        
        if (insertError) {
          throw new Error(`Failed to insert trades: ${insertError.message}`);
        }
      }
      
      setUploadStatus({ 
        success: true, 
        message: `✅ Successfully processed ${completeTrades.length} trades from CSV files!` 
      });
      alert(`✅ Successfully processed ${completeTrades.length} trades from CSV files!`);
      
      // Refresh the uploaded files list
      await fetchUploadedFiles();
      
      onUploadSuccess && onUploadSuccess();
      onUploadClose();
      
    } catch (error) {
      console.error('❌ Upload error:', error);
      setUploadStatus({
        success: false,
        message: error.message || 'Upload failed. Please try again.',
      });
      alert(`❌ Upload failed: ${error.message}`);
    } finally {
      clearTimeout(uploadTimeout);
      setIsUploading(false);
    }
  };

  // Remove file
  const removeFile = (fileName) => {
    setFiles(prev => prev.filter(f => f.name !== fileName));
    setSelectedLabels(prev => {
      const newLabels = { ...prev };
      delete newLabels[fileName];
      return newLabels;
    });
    setFileValidation(prev => {
      const newValidation = { ...prev };
      delete newValidation[fileName];
      return newValidation;
    });
  };

  // Replace file
  const replaceFile = (fileName) => {
    // Create a hidden file input
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv';
    input.style.display = 'none';
    
    input.onchange = async (e) => {
      const newFile = e.target.files[0];
      if (!newFile) return;
      
      if (newFile.type !== 'text/csv') {
        alert('⚠️ Only CSV files are allowed.');
        return;
      }
      
      // Remove the old file
      removeFile(fileName);
      
      // Add the new file
      setFiles(prev => [...prev, newFile]);
      
      // Validate the new file
      const validation = await validateCSVFile(newFile, 'History.csv'); // Default validation
      setFileValidation(prev => ({
        ...prev,
        [newFile.name]: validation
      }));
      
      // Clean up
      document.body.removeChild(input);
    };
    
    document.body.appendChild(input);
    input.click();
  };

  // Clear all files
  const clearAllFiles = () => {
    if (files.length > 0) {
      const confirmed = window.confirm('⚠️ Are you sure you want to remove all uploaded files? This action cannot be undone.');
      if (confirmed) {
        setFiles([]);
        setSelectedLabels({});
        setFileValidation({});
        setUploadStatus(null);
      }
    }
  };

  // Preview file contents
  const previewFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target.result;
      const lines = content.split('\n');
      const preview = lines.slice(0, 10).join('\n'); // Show first 10 lines
      
      const message = `📄 File Preview: ${file.name}\n\nFirst 10 lines:\n${preview}${lines.length > 10 ? '\n\n... (showing first 10 lines only)' : ''}`;
      alert(message);
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="overlay"
      onClick={(e) => e.target.classList.contains('overlay') && onUploadClose()}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
        padding: '20px'
      }}
    >
      <div 
        className="upload-container"
        style={{
          backgroundColor: 'white',
          borderRadius: '10px',
          padding: '30px',
          maxWidth: '900px',
          width: '100%',
          height: '90vh',
          overflowY: 'hidden',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="login-header" style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          marginBottom: '20px',
          position: 'relative'
        }}>
          <h1 style={{ margin: 0, color: '#495057', fontSize: '22px' }}>Upload TradingView Paper Trade Data</h1>
          <button 
            className="close-btn" 
            onClick={onUploadClose}
            style={{
              position: 'absolute',
              top: -10,
              right: -10,
              background: '#dc3545',
              color: 'white',
              border: 'none',
              borderRadius: '50%',
              width: '30px',
              height: '30px',
              cursor: 'pointer',
              fontSize: '16px',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
            }}
          >
            ×
          </button>
        </div>

        {/* Scrollable Content Area */}
        <div style={{ 
          height: 'calc(90vh - 120px)', 
          overflowY: 'auto', 
          paddingRight: '10px',
          marginRight: '-10px'
        }}>

        {/* Help Section */}
        <div style={{ marginBottom: '15px', padding: '12px', backgroundColor: '#f8f9fa', borderRadius: '5px' }}>
          <h4 style={{ margin: '0 0 8px 0', color: '#495057', fontSize: '16px' }}>📋 How to Upload:</h4>
          <ol style={{ margin: '0', paddingLeft: '18px', fontSize: '13px', color: '#6c757d' }}>
            <li>Upload any 2 CSV files from TradingView</li>
            <li>Label one as "History.csv" (contains order history)</li>
            <li>Label one as "Positions.csv" (contains position info)</li>
            <li>Select or create a trade account</li>
            <li>Click Upload to process your trades</li>
          </ol>
          <button 
            onClick={() => setShowValidationHelp(!showValidationHelp)}
            style={{ 
              background: 'none', 
              border: 'none', 
              color: '#007bff', 
              textDecoration: 'underline', 
              cursor: 'pointer',
              marginTop: '8px',
              fontSize: '11px'
            }}
          >
            {showValidationHelp ? 'Hide' : 'Show'} CSV Requirements
          </button>
          
          {showValidationHelp && (
            <div style={{ marginTop: '8px', padding: '8px', backgroundColor: '#e9ecef', borderRadius: '3px', fontSize: '11px' }}>
              <strong>History.csv must contain:</strong> Symbol, Side, Qty, Status, Closing Time<br/>
              <strong>Positions.csv must contain:</strong> Time, Text<br/>
              <em>Additional columns like Fill Price, Stop Price, Limit Price are optional but recommended.</em>
            </div>
          )}
        </div>

        {/* Dropzone for file upload */}
        <div
          {...getRootProps()}
          style={{
            padding: '15px',
            border: `2px dashed ${files.length > 2 ? '#dc3545' : '#ccc'}`,
            textAlign: 'center',
            marginBottom: '15px',
            cursor: files.length > 2 ? 'not-allowed' : 'pointer',
            transition: 'border-color 0.3s ease',
            backgroundColor: files.length > 2 ? '#fff5f5' : 'transparent'
          }}
          onMouseEnter={(e) => {
            if (files.length <= 2) {
              e.target.style.borderColor = '#007bff';
            }
          }}
          onMouseLeave={(e) => {
            if (files.length <= 2) {
              e.target.style.borderColor = '#ccc';
            }
          }}
        >
          <input {...getInputProps()} disabled={files.length > 2} />
          <p style={{ margin: '0', color: files.length > 2 ? '#dc3545' : '#6c757d' }}>
            {files.length > 2 ? '❌ Too many files (max 2)' : files.length === 2 ? '✅ Ready to upload (2/2)' : `📂 Drag & drop CSV files here, or click to select files (${files.length}/2)`}
          </p>
          <p style={{ margin: '5px 0 0 0', fontSize: '12px', color: '#adb5bd' }}>
            {files.length > 2 
              ? 'Remove files to continue (max 2 allowed)' 
              : files.length === 2 
                ? 'All files uploaded - you can now label and upload'
                : `You can upload any CSV files - we'll help you label them correctly (${files.length}/2)`
            }
          </p>
        </div>

        {/* Trade Account Selection */}
        <div style={{ marginBottom: '15px' }}>
          <label style={{ fontWeight: 'bold', color: '#495057' }}>Trade Account: <span style={{ color: '#dc3545' }}>*</span></label>
          <select
            value={selectedAccount || (newAccount ? 'new' : '')}
            onChange={handleAccountChange}
            style={{ 
              marginLeft: '10px', 
              padding: '8px', 
              borderRadius: '4px', 
              border: `1px solid ${(!selectedAccount && !newAccount.trim()) ? '#dc3545' : '#ced4da'}`,
              minWidth: '200px'
            }}
          >
            <option value="">Select an account</option>
            {tradeAccounts.map((account) => (
              <option key={account.id} value={account.account_name}>
                {account.account_name}
              </option>
            ))}
            <option value="new">+ Add New Account</option>
          </select>
          {(!selectedAccount && !newAccount.trim()) && (
            <div style={{ marginTop: '5px', fontSize: '12px', color: '#dc3545' }}>
              ⚠️ Please select an existing account or create a new one
            </div>
          )}
        </div>

        {/* New Account Input */}
        {selectedAccount === 'new' && (
          <div style={{ marginBottom: '15px' }}>
            <label style={{ fontWeight: 'bold', color: '#495057' }}>New Account Name: <span style={{ color: '#dc3545' }}>*</span></label>
            <input
              type="text"
              placeholder="Enter new account name"
              value={newAccount}
              onChange={handleNewAccountChange}
              style={{ 
                marginLeft: '10px', 
                padding: '8px', 
                width: '250px', 
                borderRadius: '4px', 
                border: `1px solid ${!newAccount.trim() ? '#dc3545' : '#ced4da'}` 
              }}
            />
            {!newAccount.trim() && (
              <div style={{ marginTop: '5px', fontSize: '12px', color: '#dc3545' }}>
                ⚠️ Please enter a new account name
              </div>
              )}
          </div>
        )}

        {/* Uploaded Files with Labels and Validation */}
        {files.length > 0 && (
          <div style={{ marginBottom: '15px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ color: '#495057', margin: '0', fontSize: '18px' }}>📁 Uploaded Files:</h3>
              <button 
                onClick={clearAllFiles}
                style={{ 
                  background: '#6c757d', 
                  color: 'white', 
                  border: 'none', 
                  borderRadius: '3px', 
                  padding: '4px 8px',
                  cursor: 'pointer',
                  fontSize: '11px'
                }}
                title="Remove all files and start over"
              >
                🗑️ Clear All
              </button>
            </div>
            {files.map((file) => (
              <div key={file.name} style={{ 
                marginBottom: '15px', 
                padding: '15px', 
                border: '1px solid #dee2e6', 
                borderRadius: '5px',
                backgroundColor: '#f8f9fa'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <strong style={{ color: '#495057' }}>{file.name}</strong>
                  <div style={{ display: 'flex', gap: '5px' }}>
                    <button 
                      onClick={() => replaceFile(file.name)}
                      style={{ 
                        background: '#ffc107', 
                        color: '#212529', 
                        border: 'none', 
                        borderRadius: '3px', 
                        padding: '2px 8px',
                        cursor: 'pointer',
                        fontSize: '12px'
                      }}
                      title="Replace this file"
                    >
                      🔄 Replace
                    </button>
                    <button 
                      onClick={() => removeFile(file.name)}
                      style={{ 
                        background: '#dc3545', 
                        color: 'white', 
                        border: 'none', 
                        borderRadius: '3px', 
                        padding: '2px 8px',
                        cursor: 'pointer',
                        fontSize: '12px'
                      }}
                      title="Remove this file"
                    >
                      ✕ Remove
                    </button>
                  </div>
                </div>
                
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '10px' }}>
                  Size: {file.size > 0 ? `${(file.size / 1024).toFixed(1)} KB` : '0 KB (empty file)'}
                  {file.size === 0 && (
                    <span style={{ color: '#dc3545', fontWeight: 'bold' }}> ⚠️ Warning: File appears to be empty</span>
                  )}
                  <button 
                    onClick={() => previewFile(file)}
                    style={{ 
                      background: 'none', 
                      border: 'none', 
                      color: '#007bff', 
                      textDecoration: 'underline', 
                      cursor: 'pointer',
                      marginLeft: '10px',
                      fontSize: '11px'
                    }}
                    title="Preview file contents"
                  >
                    👁️ Preview
                  </button>
                </div>

                <div style={{ marginBottom: '10px' }}>
                  <label style={{ fontWeight: 'bold', color: '#495057' }}>Label as: </label>
                  <select
                    onChange={(e) => handleLabelChange(file.name, e.target.value)}
                    value={selectedLabels[file.name] || ''}
                    style={{ 
                      marginLeft: '10px', 
                      padding: '5px', 
                      borderRadius: '3px', 
                      border: '1px solid #ced4da',
                      minWidth: '150px'
                    }}
                  >
                    <option value="">Select a label</option>
                    <option value="History.csv">📊 History.csv (Order History)</option>
                    <option value="Positions.csv">📈 Positions.csv (Position Info)</option>
                  </select>
                </div>

                {/* Validation Status */}
                {fileValidation[file.name] && (
                  <div style={{ 
                    padding: '8px', 
                    borderRadius: '3px',
                    backgroundColor: fileValidation[file.name].isValid ? '#d4edda' : '#f8d7da',
                    color: fileValidation[file.name].isValid ? '#155724' : '#721c24',
                    fontSize: '12px',
                    border: `1px solid ${fileValidation[file.name].isValid ? '#c3e6cb' : '#f5c6cb'}`
                  }}>
                    {fileValidation[file.name].message}
                    {!fileValidation[file.name].isValid && fileValidation[file.name].headers && (
                      <div style={{ marginTop: '5px' }}>
                        <strong>Found columns:</strong> {fileValidation[file.name].headers.join(', ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        </div> {/* Close Scrollable Content Area */}

        {/* Upload Button */}
        {canUpload() && (
          <button
            onClick={handleFileUpload}
            disabled={isUploading}
            style={{
              backgroundColor: isUploading ? '#6c757d' : '#28a745',
              color: 'white',
              padding: '12px 24px',
              border: 'none',
              borderRadius: '5px',
              cursor: isUploading ? 'not-allowed' : 'pointer',
              marginTop: '20px',
              fontSize: '16px',
              fontWeight: 'bold',
              transition: 'background-color 0.3s ease'
            }}
            onMouseEnter={(e) => !isUploading && (e.target.style.backgroundColor = '#218838')}
            onMouseLeave={(e) => !isUploading && (e.target.style.backgroundColor = isUploading ? '#6c757d' : '#28a745')}
          >
            {isUploading ? '⏳ Processing...' : '🚀 Upload & Process Trades'}
          </button>
        )}

        {/* Upload Status */}
        {uploadStatus && (
          <div
            style={{
              marginTop: '20px',
              padding: '15px',
              backgroundColor: uploadStatus.success ? '#d4edda' : '#f8d7da',
              color: uploadStatus.success ? '#155724' : '#721c24',
              borderRadius: '5px',
              border: `1px solid ${uploadStatus.success ? '#c3e6cb' : '#f5c6cb'}`
            }}
          >
            {uploadStatus.message}
          </div>
        )}

        {/* File Status Summary */}
        {files.length > 0 && (
          <div style={{ 
            marginTop: '20px', 
            padding: '15px', 
            backgroundColor: '#e7f3ff', 
            color: '#0c5460',
            borderRadius: '5px',
            border: '1px solid #bee5eb'
          }}>
            <strong>📊 File Status Summary:</strong>
            <ul style={{ margin: '10px 0', paddingLeft: '20px' }}>
              <li>Files uploaded: {files.length}/2</li>
              <li>Files labeled: {Object.keys(selectedLabels).length}/2</li>
              <li>Files validated: {Object.values(fileValidation).filter(v => v?.isValid).length}/2</li>
              <li>Trade account: {selectedAccount || newAccount.trim() ? '✅ Selected' : '❌ Required'}</li>
              <li>Ready to upload: {canUpload() ? '✅ Yes' : '❌ No'}</li>
            </ul>
            {files.length === 2 && !canUpload() && (
              <div style={{ 
                marginTop: '10px', 
                padding: '10px', 
                backgroundColor: '#fff3cd', 
                color: '#856404',
                borderRadius: '3px',
                border: '1px solid #ffeaa7'
              }}>
                <strong>⚠️ Almost ready to upload!</strong><br/>
                Please ensure all files are properly labeled and valid before proceeding.
              </div>
            )}
          </div>
        )}

        {/* Supabase Storage Files */}
        {uploadedFiles.length > 0 && (
          <div style={{ 
            marginTop: '20px', 
            padding: '15px', 
            backgroundColor: '#f8f9fa', 
            color: '#495057',
            borderRadius: '5px',
            border: '1px solid #dee2e6'
          }}>
            <strong>🗄️ Files in Supabase Storage:</strong>
            <div style={{ marginTop: '10px' }}>
              {uploadedFiles.map((file) => (
                <div key={file.name} style={{ 
                  padding: '8px', 
                  margin: '5px 0',
                  backgroundColor: '#fff',
                  borderRadius: '3px',
                  border: '1px solid #dee2e6',
                  fontSize: '12px'
                }}>
                  📄 {file.name} ({Math.round(file.metadata?.size / 1024)} KB)
                  <span style={{ color: '#6c757d', marginLeft: '10px' }}>
                    Uploaded: {new Date(file.updated_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: '10px', fontSize: '12px', color: '#6c757d' }}>
              💡 These files are permanently stored in Supabase Storage
            </div>
          </div>
        )}
      </div>
    </div>
  );
}