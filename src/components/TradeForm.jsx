import React, { useState, useEffect } from 'react';
import { Form, Input, Select, DatePicker, InputNumber, Button, message } from 'antd';
import dayjs from 'dayjs';
import { supabase } from '../supabase';
import { tradeService, tradeAccountService } from '../services/supabaseService';

const { Option } = Select;

export default function TradeForm({ onClose, onTradeCreated }) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [tradeAccounts, setTradeAccounts] = useState([]);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const getUser = async () => {
      console.log('🔍 Getting user from Supabase...');
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) {
        console.error('❌ Error getting user:', error);
      } else {
        console.log('✅ User retrieved:', user);
      }
      setUser(user);
    };
    getUser();
  }, []);

  useEffect(() => {
    if (user) {
      console.log('✅ User authenticated, fetching trade accounts...');
      fetchTradeAccounts();
    } else {
      console.log('⚠️ No user authenticated');
    }
  }, [user]);

  // Auto-populate exit stock amount with entry stock amount when it changes
  const handleEntryAmountChange = (value) => {
    const currentExitAmount = form.getFieldValue('total_exit_stock_amount');
    if (value && !currentExitAmount) {
      form.setFieldValue('total_exit_stock_amount', value);
    }
  };

  const fetchTradeAccounts = async () => {
    try {
      console.log('🔍 Fetching trade accounts...');
      const { data, error } = await tradeAccountService.getTradeAccounts();
      if (error) {
        console.error('❌ Error fetching trade accounts:', error);
        throw error;
      }
      console.log('✅ Trade accounts fetched:', data);
      setTradeAccounts(data || []);
    } catch (error) {
      console.error('❌ Error fetching trade accounts:', error);
    }
  };

  const handleSubmit = async (values) => {
    console.log('🔍 Form submission started');
    console.log('🔍 Current user:', user);
    console.log('🔍 Available trade accounts:', tradeAccounts);
    
    if (!user) {
      message.error('Please log in to create trades');
      return;
    }

    if (tradeAccounts.length === 0) {
      message.error('No trade accounts available. Please create a trade account first by uploading CSV files.');
      return;
    }

    setLoading(true);
    try {
      console.log('🔍 Form values received:', values);
      
      // Calculate PNL
      const totalBuy = values.total_entry_stock_amount * values.avg_entry_price;
      const totalSell = values.total_exit_stock_amount * values.avg_exit_price;
      const pnl = values.side === 'Buy' ? totalSell - totalBuy : totalBuy - totalSell;
      const outcome = pnl >= 0 ? 'Profit' : 'Loss';
      
      console.log('🔍 Calculated values:', { totalBuy, totalSell, pnl, outcome });

      // Calculate duration
      const entryTime = new Date(values.time_of_first_entry);
      const exitTime = new Date(values.time_of_last_exit);
      const durationMinutes = Math.round((exitTime - entryTime) / (1000 * 60));

      // Get the trade account ID from the selected account name
      console.log('🔍 Looking for trade account:', values.trade_account);
      console.log('🔍 Available accounts:', tradeAccounts);
      
      const selectedAccount = tradeAccounts.find(acc => acc.account_name === values.trade_account);
      if (!selectedAccount) {
        console.error('❌ Selected trade account not found:', values.trade_account);
        throw new Error('Selected trade account not found');
      }
      
      console.log('🔍 Selected account:', selectedAccount);

      const tradeData = {
        user_id: user.id,
        trade_account_id: selectedAccount.id,  // Use the ID instead of name
        symbol: values.symbol,
        side: values.side,
        time_of_first_entry: values.time_of_first_entry.toISOString(),
        avg_entry_price: values.avg_entry_price,
        total_entry_stock_amount: values.total_entry_stock_amount,
        time_of_last_exit: values.time_of_last_exit.toISOString(),
        avg_exit_price: values.avg_exit_price,
        total_exit_stock_amount: values.total_exit_stock_amount,
        total_buy: totalBuy,
        total_sell: totalSell,
        pnl: pnl,
        outcome: outcome,
        num_entries: values.num_entries || 1,
        num_exits: values.num_exits || 1,
        stop_loss: values.stop_loss,
        price_target: values.price_target,
        notes: values.notes
        // Note: pnl_percentage and trade_duration_minutes are not in the current schema
        // These can be calculated on the frontend when needed
      };

      console.log('🚀 Attempting to create trade with data:', tradeData);
      
      const { data: newTrade, error } = await tradeService.createTrade(tradeData);

      if (error) {
        console.error('❌ Supabase error creating trade:', error);
        throw new Error(error.message || 'Failed to create trade');
      }

      console.log('✅ Trade created successfully:', newTrade);

      message.success('Trade created successfully!');
      onTradeCreated && onTradeCreated(newTrade);
      onClose();
    } catch (error) {
      console.error('Error creating trade:', error);
      message.error(`Error creating trade: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="overlay" onClick={(e) => e.target.classList.contains('overlay') && onClose()}>
      <div className="trade-form-modal" onClick={(e) => e.stopPropagation()}>
        <div className="trade-form-header">
          <h2>Create New Trade</h2>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          className="trade-form"
        >
          <div className="form-sections">
            {/* Basic Trade Information */}
            <div className="form-section">
              <h3>Basic Information</h3>
              <div className="form-row">
                <Form.Item
                  name="symbol"
                  label="Symbol"
                  rules={[{ required: true, message: 'Symbol is required' }]}
                  className="form-item-half"
                >
                  <Input placeholder="e.g., FOREXCOM:EURUSD" />
                </Form.Item>
                
                <Form.Item
                  name="side"
                  label="Side"
                  rules={[{ required: true, message: 'Side is required' }]}
                  className="form-item-half"
                >
                  <Select placeholder="Select side">
                    <Option value="Buy">Buy</Option>
                    <Option value="Sell">Sell</Option>
                  </Select>
                </Form.Item>
              </div>

              <div className="form-row">
                <Form.Item
                  name="total_entry_stock_amount"
                  label="Quantity"
                  rules={[{ required: true, message: 'Quantity is required' }]}
                  className="form-item-half"
                >
                  <InputNumber
                    placeholder="Enter quantity"
                    style={{ width: '100%' }}
                    min={0}
                    formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                    onChange={handleEntryAmountChange}
                  />
                </Form.Item>

                <Form.Item
                  name="trade_account"
                  label="Trade Account"
                  rules={[{ required: true, message: 'Trade account is required' }]}
                  className="form-item-half"
                >
                  <Select placeholder="Select trade account">
                    {tradeAccounts.length > 0 ? (
                      tradeAccounts.map(account => (
                        <Option key={account.id} value={account.account_name}>
                          {account.account_name}
                        </Option>
                      ))
                    ) : (
                      <Option disabled value="">
                        No trade accounts available
                      </Option>
                    )}
                  </Select>
                  {tradeAccounts.length === 0 && (
                    <div style={{ color: '#ff4d4f', fontSize: '12px', marginTop: '4px' }}>
                      Please create a trade account first by uploading CSV files
                    </div>
                  )}
                </Form.Item>
              </div>
            </div>

            {/* Price Information */}
            <div className="form-section">
              <h3>Price Information</h3>
              <div className="form-row">
                <Form.Item
                  name="avg_entry_price"
                  label="Entry Price"
                  rules={[{ required: true, message: 'Entry price is required' }]}
                  className="form-item-half"
                >
                  <InputNumber
                    placeholder="0.00000"
                    style={{ width: '100%' }}
                    min={0}
                    precision={5}
                  />
                </Form.Item>

                <Form.Item
                  name="avg_exit_price"
                  label="Exit Price"
                  rules={[{ required: true, message: 'Exit price is required' }]}
                  className="form-item-half"
                >
                  <InputNumber
                    placeholder="0.00000"
                    style={{ width: '100%' }}
                    min={0}
                    precision={5}
                  />
                </Form.Item>
              </div>

              <div className="form-row">
                <Form.Item
                  name="total_exit_stock_amount"
                  label="Exit Stock Amount"
                  rules={[{ required: true, message: 'Exit stock amount is required' }]}
                  className="form-item-half"
                >
                  <InputNumber
                    placeholder="0"
                    style={{ width: '100%' }}
                    min={0}
                    precision={0}
                    formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                  />
                  <div style={{ color: '#6c757d', fontSize: '12px', marginTop: '4px' }}>
                    💡 Usually same as entry quantity, but can differ for partial exits
                  </div>
                </Form.Item>
              </div>

              <div className="form-row">
                <Form.Item
                  name="stop_loss"
                  label="Stop Loss"
                  className="form-item-half"
                >
                  <InputNumber
                    placeholder="0.00000"
                    style={{ width: '100%' }}
                    min={0}
                    precision={5}
                  />
                </Form.Item>

                <Form.Item
                  name="price_target"
                  label="Take Profit"
                  className="form-item-half"
                >
                  <InputNumber
                    placeholder="0.00000"
                    style={{ width: '100%' }}
                    min={0}
                    precision={5}
                  />
                </Form.Item>
              </div>
            </div>

            {/* Trade Execution Details */}
            <div className="form-section">
              <h3>Execution Details</h3>
              <div className="form-row">
                <Form.Item
                  name="num_entries"
                  label="Number of Entries"
                  rules={[{ required: true, message: 'Number of entries is required' }]}
                  className="form-item-half"
                >
                  <InputNumber
                    placeholder="1"
                    style={{ width: '100%' }}
                    min={1}
                    integer
                  />
                </Form.Item>

                <Form.Item
                  name="num_exits"
                  label="Number of Exits"
                  rules={[{ required: true, message: 'Number of exits is required' }]}
                  className="form-item-half"
                >
                  <InputNumber
                    placeholder="1"
                    style={{ width: '100%' }}
                    min={1}
                    integer
                  />
                </Form.Item>
              </div>

              <div className="form-row">
                <Form.Item
                  name="time_of_first_entry"
                  label="Entry Date & Time"
                  rules={[{ required: true, message: 'Entry date is required' }]}
                  className="form-item-half"
                >
                  <DatePicker
                    showTime={{ format: 'HH:mm:ss' }}
                    format="YYYY-MM-DD HH:mm:ss"
                    style={{ width: '100%' }}
                    placeholder="Select entry date & time"
                  />
                </Form.Item>

                <Form.Item
                  name="time_of_last_exit"
                  label="Exit Date & Time"
                  rules={[{ required: true, message: 'Exit date is required' }]}
                  className="form-item-half"
                >
                  <DatePicker
                    showTime={{ format: 'HH:mm:ss' }}
                    format="YYYY-MM-DD HH:mm:ss"
                    style={{ width: '100%' }}
                    placeholder="Select exit date & time"
                  />
                </Form.Item>
              </div>
            </div>

            {/* Notes */}
            <div className="form-section">
              <h3>Notes</h3>
              <Form.Item name="notes" label="Trade Notes">
                <Input.TextArea
                  rows={4}
                  placeholder="Enter any additional notes about this trade..."
                />
              </Form.Item>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="trade-form-actions">
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              size="large"
              style={{ marginRight: '8px' }}
            >
              {loading ? 'Creating...' : 'Create Trade'}
            </Button>
            
            <Button onClick={onClose} size="large">
              Cancel
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
}