import React, { useState } from 'react';
import { Table as AntTable, Pagination, Button, Space, Select, DatePicker, Card, Row, Col, Tooltip } from 'antd'; // Import Tooltip
import JournalEntry from './JournalEntry';
import TradeEdit from './TradeEdit';
import dayjs from 'dayjs'; // Import dayjs for date operations
import { tradeAccountService } from '../services/supabaseService';

const { Option } = Select;
const { RangePicker } = DatePicker;

export default function Table({ tradedata }) {
  const [currentPage, setCurrentPage] = useState(1); // Track the current page
  const [pageSize, setPageSize] = useState(10); // Track the current page size
  const [sortedData, setSortedData] = useState([]); // To store the sorted dataset
  const [journalModalVisible, setJournalModalVisible] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedTradeForEdit, setSelectedTradeForEdit] = useState(null);
  const [selectedAccount, setSelectedAccount] = useState('all'); // For account filtering
  const [dateRange, setDateRange] = useState(null); // For date range filtering
  const [tradeAccounts, setTradeAccounts] = useState([]); // Store trade account names

  // Initialize sortedData when tradedata changes
  React.useEffect(() => {
    setSortedData(tradedata);
  }, [tradedata]);

  // Fetch trade accounts for filter dropdown
  React.useEffect(() => {
    const fetchTradeAccounts = async () => {
      try {
        const { data: accounts, error } = await tradeAccountService.getTradeAccounts();
        if (error) {
          console.error('❌ Error fetching trade accounts:', error);
          return;
        }
        setTradeAccounts(accounts || []);
        console.log('✅ Fetched trade accounts for filter:', accounts);
      } catch (error) {
        console.error('❌ Error fetching trade accounts:', error);
      }
    };

    fetchTradeAccounts();
  }, []);

  // Function for handling row click - now opens journal modal
  function clickHandler(tradeInput) {
    // Get the most up-to-date trade data from sortedData
    const currentTrade = sortedData.find(t => t.id === tradeInput.id);
    if (currentTrade) {
      setSelectedTrade(currentTrade);
    } else {
      setSelectedTrade(tradeInput);
    }
    setJournalModalVisible(true);
  }

  // Function to handle journal button click
  const handleJournalClick = (trade, event) => {
    event.stopPropagation(); // Prevent row click
    
    // Get the most up-to-date trade data from sortedData
    const currentTrade = sortedData.find(t => t.id === trade.id);
    if (currentTrade) {
      setSelectedTrade(currentTrade);
    } else {
      setSelectedTrade(trade);
    }
    setJournalModalVisible(true);
  };

  // Function to handle edit button click
  const handleEditClick = (trade, event) => {
    event.stopPropagation(); // Prevent row click
    
    // Get the most up-to-date trade data from sortedData
    const currentTrade = sortedData.find(t => t.id === trade.id);
    if (currentTrade) {
      setSelectedTradeForEdit(currentTrade);
    } else {
      setSelectedTradeForEdit(currentTrade);
    }
    setShowEditModal(true);
  };

  // Function to handle trade update
  const handleTradeUpdate = (updatedTrade) => {
    // Update the local data
    const updatedData = sortedData.map(trade => 
      trade.id === updatedTrade.id ? updatedTrade : trade
    );
    setSortedData(updatedData);
    
    // Also update the original tradedata prop if needed
    if (tradedata) {
      const updatedOriginalData = tradedata.map(trade => 
        trade.id === updatedTrade.id ? updatedTrade : trade
      );
      // Note: In a real app, you might want to call a parent callback to update the main data
    }
  };

  // Function to handle trade deletion
  const handleTradeDelete = (deletedTradeId) => {
    // Remove the deleted trade from local data
    const updatedData = sortedData.filter(trade => trade.id !== deletedTradeId);
    setSortedData(updatedData);
    
    // Also update the original tradedata prop if needed
    if (tradedata) {
      const updatedOriginalData = tradedata.filter(trade => trade.id !== deletedTradeId);
      // Note: In a real app, you might want to call a parent callback to update the main data
    }
  };

  // Function to handle account filtering
  const handleAccountFilter = (account) => {
    setSelectedAccount(account);
    setCurrentPage(1); // Reset to first page when filtering
    applyFilters(account, dateRange);
  };

  // Function to handle date range filtering
  const handleDateRangeFilter = (dates) => {
    setDateRange(dates);
    setCurrentPage(1); // Reset to first page when filtering
    applyFilters(selectedAccount, dates);
  };

  // Function to get the display month for the date picker based on selected range
  const getDisplayMonth = () => {
    if (!dateRange || dateRange.length !== 2) return undefined;
    
    const startDate = dateRange[0];
    const endDate = dateRange[1];
    const diffInDays = endDate.diff(startDate, 'day');
    
    // If range is 1 month or less, show the month of the start date
    if (diffInDays <= 31) {
      return startDate;
    }
    
    // If range is more than 1 month, show the month of the end date (most recent)
    return endDate;
  };

  // Function to apply both filters together
  const applyFilters = (account, dates) => {
    let filtered = [...tradedata];
    
    // Apply account filter
    if (account && account !== 'all') {
      filtered = filtered.filter(trade => trade.trade_accounts?.account_name === account);
    }
    
    // Apply date filter
    if (dates && dates.length === 2) {
      const startDate = dates[0].startOf('day');
      const endDate = dates[1].endOf('day');
      
      filtered = filtered.filter(trade => {
        const entryDate = new Date(trade.time_of_first_entry);
        const exitDate = new Date(trade.time_of_last_exit);
        
        // Check if either entry or exit date falls within the range
        return (entryDate >= startDate && entryDate <= endDate) || 
               (exitDate >= startDate && exitDate <= endDate);
      });
    }
    
    setSortedData(filtered);
  };

  // Function to clear all filters
  const clearFilters = () => {
    setSelectedAccount('all');
    setDateRange(null);
    setCurrentPage(1);
    setSortedData(tradedata);
  };

  // Check if any filters are active
  const hasActiveFilters = selectedAccount !== 'all' || dateRange;

  // Get account names for filter dropdown from fetched trade accounts
  const accountOptions = React.useMemo(() => {
    return tradeAccounts.map(account => account.account_name).sort();
  }, [tradeAccounts]);

  // Function to calculate Risk/Reward (RR) - based on actual trade outcomes
  const calculateRiskReward = (row) => {
    const { stop_loss, avg_entry_price, avg_exit_price, side } = row;
    if (!stop_loss || !avg_entry_price || !avg_exit_price) return 0;

    try {
      const entryPrice = parseFloat(avg_entry_price);
      const exitPrice = parseFloat(avg_exit_price);
      const stopLoss = parseFloat(stop_loss);
      
      if (side === 'Buy' || side === 'LONG') {
        // For long trades
        const actualPnL = exitPrice - entryPrice;
        const riskDistance = entryPrice - stopLoss;
        
        if (actualPnL > 0) {
          // Winning trade - calculate actual R-multiple
          const rewardDistance = exitPrice - entryPrice;
          return riskDistance > 0 ? (rewardDistance / riskDistance) : 0;
        } else {
          // Losing trade - always -1R
          return -1.0;
        }
      } else {
        // For short trades
        const actualPnL = entryPrice - exitPrice;
        const riskDistance = stopLoss - entryPrice;
        
        if (actualPnL > 0) {
          // Winning trade - calculate actual R-multiple
          const rewardDistance = entryPrice - exitPrice;
          return riskDistance > 0 ? (rewardDistance / riskDistance) : 0;
        } else {
          // Losing trade - always -1R
          return -1.0;
        }
      }
    } catch (e) {
      console.error('Error calculating risk/reward:', e);
      return 0;
    }
  };

  // Function to calculate duration between entry and exit
  const calculateDuration = (entryDatetime, exitDatetime) => {
    if (!entryDatetime || !exitDatetime) return { duration: 'N/A', durationInMinutes: 0 };

    const entry = new Date(entryDatetime);
    const exit = new Date(exitDatetime);
    const diffMs = exit - entry;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    let duration;
    if (diffDays > 0) {
      duration = `${diffDays}d ${diffHours % 24}h ${diffMins % 60}m`;
    } else if (diffHours > 0) {
      duration = `${diffHours}h ${diffMins % 60}m`;
    } else {
      duration = `${diffMins}m`;
    }

    return { duration, durationInMinutes: diffMins };
  };

  // Prepare data for Ant Design Table
  const data = sortedData.map((tradeInput) => ({
    ...tradeInput,
    pnl: tradeInput.pnl,
    outcome: tradeInput.outcome,
    risk_reward: calculateRiskReward(tradeInput), // Add RiskReward column to data
    duration: calculateDuration(tradeInput.time_of_first_entry, tradeInput.time_of_last_exit), // Add duration to data
    durationInMinutes: calculateDuration(
      tradeInput.time_of_first_entry,
      tradeInput.time_of_last_exit
    ).durationInMinutes,
  }));

  // Columns for the Ant Design Table
  const columns = [
    {
      title: 'TradeID',
      dataIndex: 'id',
      key: 'id',
      sorter: { compare: (a, b) => a.id - b.id, multiple: 1 },
    },
    {
      title: 'Symbol',
      dataIndex: 'symbol',
      key: 'symbol',
      sorter: { compare: (a, b) => a.symbol.localeCompare(b.symbol), multiple: 2 },
    },
    {
      title: 'Side',
      dataIndex: 'side',
      key: 'side',
      sorter: { compare: (a, b) => a.side.localeCompare(b.side), multiple: 3 },
      render: (text) => text
    },
    { title: 'Quantity', dataIndex: 'total_entry_stock_amount', key: 'total_entry_stock_amount' },
    { 
      title: 'Entry Price', 
      dataIndex: 'avg_entry_price', 
      key: 'avg_entry_price',
      render: (text) => text
    },
    { 
      title: 'Exit Price', 
      dataIndex: 'avg_exit_price', 
      key: 'avg_exit_price',
      render: (text) => text
    },
    { title: 'No. Entries', dataIndex: 'num_entries', key: 'num_entries' },
    { title: 'No. Exits', dataIndex: 'num_exits', key: 'num_exits' },
    { 
      title: 'SL', 
      dataIndex: 'stop_loss', 
      key: 'stop_loss',
      render: (text) => text
    },
    { 
      title: 'TP', 
      dataIndex: 'price_target', 
      key: 'price_target',
      render: (text) => text
    },
    {
      title: 'R-Multiple',
      dataIndex: 'risk_reward',
      key: 'risk_reward',
      render: (text, record) => calculateRiskReward(record),
    },
    {
      title: 'Duration',
      dataIndex: 'duration',
      key: 'duration',
      render: (text, record) =>
        calculateDuration(record.time_of_first_entry, record.time_of_last_exit).duration,
      sorter: { compare: (a, b) => a.durationInMinutes - b.durationInMinutes, multiple: 4 },
    },
    {
      title: 'Entry DateTime',
      dataIndex: 'time_of_first_entry',
      key: 'time_of_first_entry',
      sorter: {
        compare: (a, b) => new Date(a.time_of_first_entry) - new Date(b.time_of_first_entry),
        multiple: 5,
      },
    },
    {
      title: 'Exit DateTime',
      dataIndex: 'time_of_last_exit',
      key: 'time_of_last_exit',
      sorter: {
        compare: (a, b) => new Date(a.time_of_last_exit) - new Date(b.time_of_last_exit),
        multiple: 6,
      },
    },
    {
      title: 'Outcome',
      dataIndex: 'outcome',
      key: 'outcome',
      render: (text, record) => {
        const { side, total_entry_stock_amount, avg_entry_price, avg_exit_price } = record;
        const results =
          side === 'Buy'
            ? total_entry_stock_amount * (avg_exit_price - avg_entry_price) > 0
            : total_entry_stock_amount * (avg_exit_price - avg_entry_price) < 0;
        return (
          <span className={results ? 'outcomeProfit' : 'outcomeLost'}>
            {results ? 'Profit' : 'Loss'}
          </span>
        );
      },
    },
    {
      title: 'PNL',
      dataIndex: 'pnl',
      key: 'pnl',
      render: (text, record) => {
        const { side, total_entry_stock_amount, avg_entry_price, avg_exit_price } = record;
        const results =
          side === 'Buy'
            ? total_entry_stock_amount * (avg_exit_price - avg_entry_price) > 0
            : total_entry_stock_amount * (avg_exit_price - avg_entry_price) < 0;
        const pnl =
          side === 'Buy'
            ? Math.round(total_entry_stock_amount * (avg_exit_price - avg_entry_price))
            : Math.round(total_entry_stock_amount * -1 * (avg_exit_price - avg_entry_price));
        return <span className={results ? 'outcomeProfit' : 'outcomeLost'}>${pnl}</span>;
      },
      sorter: { compare: (a, b) => a.pnl - b.pnl, multiple: 7 },
    },
    {
      title: 'Journal',
      key: 'journal',
      render: (text, record) => (
        <Button
          type="primary"
          size="small"
          onClick={(event) => handleJournalClick(record, event)}
          className="rounded-3 border-0"
          style={{ 
            background: 'linear-gradient(135deg, #52c41a 0%, #389e0d 100%)',
            border: 'none',
            boxShadow: '0 2px 8px rgba(82, 196, 26, 0.3)',
            transition: 'all 0.3s ease'
          }}
          onMouseEnter={(e) => {
            e.target.style.transform = 'translateY(-1px)';
            e.target.style.boxShadow = '0 4px 12px rgba(82, 196, 26, 0.4)';
          }}
          onMouseLeave={(e) => {
            e.target.style.transform = 'translateY(0)';
            e.target.style.boxShadow = '0 2px 8px rgba(82, 196, 26, 0.3)';
          }}
        >
          <svg className="me-1" style={{width: '1rem', height: '1rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          Journal
        </Button>
      ),
    },
    {
      title: 'Edit',
      key: 'edit',
      render: (text, record) => (
        <Button
          type="primary"
          size="small"
          onClick={(event) => handleEditClick(record, event)}
          className="rounded-3 border-0"
          style={{
            background: 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)',
            border: 'none',
            boxShadow: '0 2px 8px rgba(24, 144, 255, 0.3)',
            transition: 'all 0.3s ease'
          }}
          onMouseEnter={(e) => {
            e.target.style.transform = 'translateY(-1px)';
            e.target.style.boxShadow = '0 4px 12px rgba(24, 144, 255, 0.4)';
          }}
          onMouseLeave={(e) => {
            e.target.style.transform = 'translateY(0)';
            e.target.style.boxShadow = '0 2px 8px rgba(24, 144, 255, 0.3)';
          }}
        >
          <svg className="me-1" style={{width: '1rem', height: '1rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
          Edit
        </Button>
      ),
    },
  ];

  // Sorting function for sorting entire dataset before pagination
  const handleTableChange = (pagination, filters, sorter) => {
    let sorted = [...sortedData];

    // Apply sorting to the full dataset
    if (Array.isArray(sorter)) {
      sorter.forEach((sort) => {
        const { columnKey, order } = sort;
        if (order) {
          sorted = sorted.sort((a, b) => {
            if (order === 'ascend') {
              return a[columnKey] > b[columnKey] ? 1 : -1;
            } else {
              return a[columnKey] < b[columnKey] ? 1 : -1;
            }
          });
        }
      });
    } else if (sorter.field && sorter.order) {
      const { field, order } = sorter;
      sorted = sorted.sort((a, b) => {
        if (order === 'ascend') {
          return a[field] > b[field] ? 1 : -1;
        } else {
          return a[field] < b[field] ? 1 : -1;
        }
      });
    }

    setSortedData(sorted); // Apply the sorted data to the state
  };

  // Slice the data based on the current page and page size
  const currentData = sortedData.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="content-section">
      {/* Modern Header */}
      <div className="page-header">
        <div className="d-flex align-items-center justify-content-between">
          <div>
            <h1 className="display-6 fw-bold mb-2">
              Historical Trades
            </h1>
            <p className="text-muted fs-6 mb-0">Track and analyze your trading performance</p>
          </div>
          <div className="d-flex align-items-center">
            <div className="me-3 text-end">
              <div className="fw-bold fs-5 text-primary">{sortedData.length}</div>
              <div className="text-muted small">Total Trades</div>
            </div>
            <div className="text-end">
              <div className="fw-bold fs-5 text-success">
                {sortedData.filter(t => t.pnl > 0).length}
              </div>
              <div className="text-muted small">Profitable</div>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Filter Section */}
      <div className="filter-section">
        <div className="d-flex align-items-center mb-3">
          <svg className="me-2 text-primary" style={{width: '1.25rem', height: '1.25rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.207A1 1 0 013 6.5V4z" />
          </svg>
          <span className="fw-semibold">Trade Filters</span>
          {hasActiveFilters && (
            <span className="badge bg-warning text-dark ms-2 px-2 py-1 rounded-pill small">
              ACTIVE
            </span>
          )}
        </div>

        {/* Active Filters Display - Integrated into main filter section */}
        {hasActiveFilters && (
          <div style={{ 
            marginBottom: '16px', 
            padding: '8px 12px', 
            backgroundColor: '#f6ffed', 
            border: '1px solid #b7eb8f',
            borderRadius: '6px',
            fontSize: '14px',
            color: '#52c41a'
          }}>
            <span style={{ fontWeight: '500' }}>Active Filters:</span>
            {selectedAccount !== 'all' && (
              <span style={{ marginLeft: '8px' }}>
                Account: <strong>{selectedAccount}</strong>
              </span>
            )}
            {dateRange && (
              <span style={{ marginLeft: '8px' }}>
                Date Range: <strong>
                  {dateRange[0].format('MMM DD, YYYY')} - {dateRange[1].format('MMM DD, YYYY')}
                </strong>
                <span style={{ marginLeft: '8px', fontSize: '12px', opacity: 0.8 }}>
                  💡 Tip: Manually navigate calendar to {getDisplayMonth() ? getDisplayMonth().format('MMMM YYYY') : 'the filtered month'}
                </span>
              </span>
            )}
          </div>
        )}
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <div className="fw-semibold mb-2 text-dark">
              Account
            </div>
            <Select
              value={selectedAccount}
              style={{ width: '100%' }}
              placeholder="Select account"
              onChange={handleAccountFilter}
              className="rounded-3"
            >
              <Option value="all">All Accounts</Option>
              {tradeAccounts.map(account => (
                <Option key={account.id} value={account.account_name}>
                  {account.account_name}
                </Option>
              ))}
            </Select>
          </Col>
          
          <Col xs={24} sm={12} md={6}>
            <div className="fw-semibold mb-2 text-dark">
              Date Range
            </div>
            <RangePicker
              value={dateRange}
              onChange={handleDateRangeFilter}
              style={{ width: '100%' }}
              className="rounded-3"
              placeholder={['Start Date', 'End Date']}
            />
          </Col>
          
          <Col xs={24} sm={12} md={6}>
            <div className="fw-semibold mb-2 text-dark">
              Actions
            </div>
            <div className="d-flex gap-2">
              <Button
                type="primary"
                size="small"
                onClick={applyFilters}
                className="rounded-3"
                style={{
                  background: 'linear-gradient(135deg, #0d6efd 0%, #6610f2 100%)',
                  border: 'none',
                  boxShadow: '0 2px 8px rgba(13, 110, 253, 0.3)'
                }}
              >
                <svg className="me-1" style={{width: '1rem', height: '1rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.207A1 1 0 013 6.5V4z" />
                </svg>
                Apply
              </Button>
              <Button
                size="small"
                onClick={clearFilters}
                className="rounded-3"
                style={{
                  border: '1px solid #dee2e6',
                  color: '#6c757d'
                }}
              >
                <svg className="me-1" style={{width: '1rem', height: '1rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Clear
              </Button>
            </div>
          </Col>
          
          <Col xs={24} sm={12} md={6}>
            <div className="fw-semibold mb-2 text-dark">
              Quick Stats
            </div>
            <div className="text-muted small">
              {(() => {
                const longTrades = sortedData.filter(trade => 
                  trade.side && (trade.side.toUpperCase() === 'LONG' || trade.side.toUpperCase() === 'BUY')
                ).length;
                const shortTrades = sortedData.filter(trade => 
                  trade.side && (trade.side.toUpperCase() === 'SHORT' || trade.side.toUpperCase() === 'SELL')
                ).length;
                
                return (
                  <div>
                    <div className="mb-1">
                      <span className="text-success">📈 {longTrades}</span> Long | 
                      <span className="text-danger"> 📉 {shortTrades}</span> Short
                    </div>
                    <div className="text-primary">📊 {sortedData.length} Total</div>
                  </div>
                );
              })()}
            </div>
          </Col>
        </Row>
      </div>



      {/* Enhanced Trade Table */}
      <div className="content-card">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <h6 className="mb-0 fw-semibold">Trade Details</h6>
          <div className="text-muted small">
            Showing {Math.min(currentPage * pageSize, sortedData.length)} of {sortedData.length} trades
          </div>
        </div>
        
        <div className="table-responsive">
          <table className="table table-hover table-sm">
            <thead className="table-light">
              <tr className="table-light">
                <th className="text-nowrap" style={{width: '60px'}}>ID</th>
                <th className="text-nowrap" style={{width: '120px'}}>Symbol</th>
                <th className="text-nowrap" style={{width: '80px'}}>Side</th>
                <th className="text-nowrap" style={{width: '100px'}}>Qty</th>
                <th className="text-nowrap" style={{width: '100px'}}>Entry</th>
                <th className="text-nowrap" style={{width: '100px'}}>Exit</th>
                <th className="text-nowrap" style={{width: '80px'}}>Entries</th>
                <th className="text-nowrap" style={{width: '80px'}}>Exits</th>
                <th className="text-nowrap" style={{width: '100px'}}>SL</th>
                <th className="text-nowrap" style={{width: '100px'}}>TP</th>
                <th className="text-nowrap" style={{width: '100px'}}>R-Mult</th>
                <th className="text-nowrap" style={{width: '100px'}}>Duration</th>
                <th className="text-nowrap" style={{width: '120px'}}>Entry Time</th>
                <th className="text-nowrap" style={{width: '120px'}}>Exit Time</th>
                <th className="text-nowrap" style={{width: '80px'}}>Outcome</th>
                <th className="text-nowrap" style={{width: '90px'}}>P&L</th>
                <th className="text-nowrap" style={{width: '120px'}}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentData.map((trade) => (
                <tr 
                  key={trade.id} 
                  className="align-middle" 
                  onClick={() => clickHandler(trade)}
                  style={{cursor: 'pointer'}}
                >
                  <td className="text-nowrap fw-medium">{trade.id}</td>
                  <td className="text-nowrap small">{trade.symbol}</td>
                  <td className="text-nowrap">
                    <span className={`badge ${trade.side?.toUpperCase() === 'BUY' || trade.side?.toUpperCase() === 'LONG' ? 'bg-success' : 'bg-danger'} rounded-pill small`}>
                      {trade.side}
                    </span>
                  </td>
                  <td className="text-nowrap small">{trade.total_entry_stock_amount?.toLocaleString()}</td>
                  <td className="text-nowrap small">${trade.avg_entry_price?.toFixed(4)}</td>
                  <td className="text-nowrap small">${trade.avg_exit_price?.toFixed(4)}</td>
                  <td className="text-nowrap small">{trade.num_entries}</td>
                  <td className="text-nowrap small">{trade.num_exits}</td>
                  <td className="text-nowrap small">${trade.stop_loss?.toFixed(4) || 'N/A'}</td>
                  <td className="text-nowrap small">${trade.price_target?.toFixed(4) || 'N/A'}</td>
                  <td className="text-nowrap small">
                    <span className={`fw-medium ${(() => {
                      const rr = calculateRiskReward(trade);
                      return rr >= 0 ? 'text-success' : 'text-danger';
                    })()}`}>
                      {(() => {
                        const rr = calculateRiskReward(trade);
                        return typeof rr === 'number' ? rr.toFixed(2) : '0.00';
                      })()}
                    </span>
                  </td>
                  <td className="text-nowrap small">{(() => {
                    const durationObj = calculateDuration(trade.time_of_first_entry, trade.time_of_last_exit);
                    return durationObj.duration || 'N/A';
                  })()}</td>
                  <td className="text-nowrap small">
                    <div className="small">
                      {new Date(trade.time_of_first_entry).toLocaleDateString('en-GB')}
                    </div>
                    <div className="text-muted" style={{fontSize: '0.75rem'}}>
                      {new Date(trade.time_of_first_entry).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'})}
                    </div>
                  </td>
                  <td className="text-nowrap small">
                    <div className="small">
                      {new Date(trade.time_of_last_exit).toLocaleDateString('en-GB')}
                    </div>
                    <div className="text-muted" style={{fontSize: '0.75rem'}}>
                      {new Date(trade.time_of_last_exit).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'})}
                    </div>
                  </td>
                  <td className="text-nowrap">
                    <span className={`badge ${trade.outcome === 'Profit' ? 'bg-success' : 'bg-danger'} rounded-pill small`}>
                      {trade.outcome}
                    </span>
                  </td>
                  <td className="text-nowrap">
                    <span className={`fw-bold ${trade.pnl >= 0 ? 'text-success' : 'text-danger'}`}>
                      ${trade.pnl?.toLocaleString()}
                    </span>
                  </td>
                  <td className="text-nowrap">
                    <div className="d-flex gap-1">
                      <Button
                        size="small"
                        type="text"
                        onClick={(e) => handleJournalClick(trade, e)}
                        className="p-1"
                        style={{
                          color: '#28a745',
                          border: '1px solid #28a745',
                          borderRadius: '6px',
                          minWidth: 'auto'
                        }}
                      >
                        <svg style={{width: '0.875rem', height: '0.875rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                      </Button>
                      <Button
                        size="small"
                        type="text"
                        onClick={(e) => handleEditClick(trade, e)}
                        className="p-1"
                        style={{
                          color: '#0d6efd',
                          border: '1px solid #0d6efd',
                          borderRadius: '6px',
                          minWidth: 'auto'
                        }}
                      >
                        <svg style={{width: '0.875rem', height: '0.875rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modern Pagination and Stats */}
      <div className="stats-grid">
        <div className="stats-card">
          <div className="d-flex align-items-center mb-3">
            <div className="bg-primary bg-opacity-10 rounded-circle p-2 me-3">
              <svg className="text-primary" style={{width: '1.25rem', height: '1.25rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h6 className="mb-0 fw-semibold">Trade Distribution</h6>
          </div>
          <div className="text-muted small">
            {(() => {
              const longTrades = sortedData.filter(trade => 
                trade.side && (trade.side.toUpperCase() === 'LONG' || trade.side.toUpperCase() === 'BUY')
              ).length;
              const shortTrades = sortedData.filter(trade => 
                trade.side && (trade.side.toUpperCase() === 'SHORT' || trade.side.toUpperCase() === 'SELL')
              ).length;
              
              return (
                <>
                  <div className="mb-2">
                    <span className="text-success fw-semibold">📈 {longTrades}</span> Long | 
                    <span className="text-danger fw-semibold"> 📉 {shortTrades}</span> Short
                  </div>
                  <div className="text-primary fw-semibold">📊 Total: {sortedData.length}</div>
                </>
              );
            })()}
          </div>
        </div>
        
        <div className="stats-card">
          <div className="d-flex align-items-center mb-3">
            <div className="bg-info bg-opacity-10 rounded-circle p-2 me-3">
              <svg className="text-info" style={{width: '1.25rem', height: '1.25rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h6 className="mb-0 fw-semibold">Current View</h6>
          </div>
          <div className="text-muted small">
            <div className="mb-2">
              <span className="text-primary fw-semibold">📄 Page {currentPage}</span> of {Math.ceil(sortedData.length / pageSize)}
            </div>
            <div className="mb-2">
              <span className="text-info fw-semibold">📊 {pageSize}</span> per page
            </div>
            <div className="text-success fw-semibold">
              🔄 Showing {Math.min(currentPage * pageSize, sortedData.length)} of {sortedData.length}
            </div>
          </div>
        </div>
        
        <div className="stats-card">
          <div className="d-flex align-items-center mb-3">
            <div className="bg-warning bg-opacity-10 rounded-circle p-2 me-3">
              <svg className="text-warning" style={{width: '1.25rem', height: '1.25rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
            </div>
            <h6 className="mb-0 fw-semibold">Performance</h6>
          </div>
          <div className="text-muted small">
            <div className="mb-2">
              <span className="text-success fw-semibold">💰 Profitable:</span> {sortedData.filter(t => t.pnl > 0).length}
            </div>
            <div className="mb-2">
              <span className="text-danger fw-semibold">📉 Losses:</span> {sortedData.filter(t => t.pnl < 0).length}
            </div>
            <div className="text-warning fw-semibold">
              📊 Win Rate: {sortedData.length > 0 ? Math.round((sortedData.filter(t => t.pnl > 0).length / sortedData.length) * 100) : 0}%
            </div>
          </div>
        </div>
      </div>

      {/* Modern Pagination */}
      <div className="d-flex justify-content-center">
        <div className="content-card" style={{padding: 'var(--spacing-lg)'}}>
          <Pagination
            current={currentPage}
            pageSize={pageSize}
            total={sortedData.length}
            showSizeChanger
            pageSizeOptions={['5', '10', '15', '20']}
            onChange={(page, pageSize) => {
              setCurrentPage(page);
              setPageSize(pageSize);
            }}
            showTotal={(total, range) => {
              const start = range[0];
              const end = range[1];
              const filteredText = hasActiveFilters ? ' (filtered)' : '';
              return `${start}-${end} of ${total} trades${filteredText}`;
            }}
            className="text-center"
          />
        </div>
      </div>

      {/* Conditionally render the selected trade details */}
      {journalModalVisible && selectedTrade && (
        <JournalEntry
          trade={selectedTrade}
          visible={journalModalVisible}
          onClose={() => {
            setJournalModalVisible(false);
            setSelectedTrade(null);
          }}
          onSave={() => {
            // Optionally refresh data or show success message
            console.log('Journal saved successfully');
          }}
        />
      )}

      {/* Conditionally render the edit modal */}
      {showEditModal && selectedTradeForEdit && (
        <TradeEdit
          trade={selectedTradeForEdit}
          onClose={() => {
            setShowEditModal(false);
            setSelectedTradeForEdit(null);
          }}
          onSave={handleTradeUpdate}
          onDelete={handleTradeDelete}
        />
      )}
    </div>
  );
}