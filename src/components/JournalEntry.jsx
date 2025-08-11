import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Input, Space, Divider, Alert, Tooltip } from 'antd';
import { supabase } from '../supabase';
import { journalService } from '../services/supabaseService';
import config from '../config';

const { TextArea } = Input;

// Dynamic import for TinyMCE
let Editor = null;
let TinyMCELoaded = false;

export default function JournalEntry({ trade, visible, onClose, onSave }) {
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [existingJournal, setExistingJournal] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [editorError, setEditorError] = useState(false);
  const [tinyMCEReady, setTinyMCEReady] = useState(false);

  // Add safety check for trade prop
  if (!trade) {
    console.error('❌ JournalEntry: trade prop is null or undefined');
    return null;
  }

  // Load TinyMCE when component mounts
  useEffect(() => {
    const loadTinyMCE = async () => {
      if (TinyMCELoaded) return;
      
      try {
        const TinyMCEModule = await import('@tinymce/tinymce-react');
        Editor = TinyMCEModule.Editor;
        TinyMCELoaded = true;
        setTinyMCEReady(true);
        console.log('✅ TinyMCE loaded successfully');
      } catch (error) {
        console.warn('⚠️ TinyMCE not available, falling back to basic textarea:', error);
        TinyMCELoaded = true;
        setTinyMCEReady(true);
      }
    };
    
    loadTinyMCE();
  }, []);

  // Reset editor state when trade changes
  useEffect(() => {
    if (visible && trade && user && trade.symbol && trade.side) {
      // Reset editor state when opening a new journal
      setEditorError(false);
      fetchExistingJournal();
      setTitle(`Journal for ${trade.symbol} - ${trade.side} Trade`);
    }
  }, [visible, trade, user]);

  // Always show editor once TinyMCE is loaded, regardless of state
  const shouldShowEditor = () => {
    return TinyMCELoaded && Editor && !editorError;
  };

  // Check if API key is valid
  const isApiKeyValid = () => {
    const apiKey = config.tinymce?.apiKey || import.meta.env.VITE_TINYMCE_API_KEY;
    return apiKey && apiKey !== 'your-actual-api-key-here' && apiKey.length < 50;
  };

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    fetchUser();
  }, []);

  const fetchExistingJournal = async () => {
    try {
      if (!trade || !trade.id) {
        console.error('❌ Cannot fetch journal: trade or trade.id is missing');
        return;
      }
      
      const journal = await journalService.getJournalByTradeId(trade.id);
      console.log('🔍 Fetched journal data:', journal); // Debug log
      if (journal && journal.data) {
        setExistingJournal(journal.data);
        setContent(journal.data.journal_content || '');
        setTitle(`Journal for ${trade.symbol} - ${trade.side} Trade`);
        setIsEditing(true);
        console.log('✅ Existing journal found, journal_id:', journal.data.journal_id); // Debug log
      } else {
        setExistingJournal(null);
        setContent('');
        setTitle(`Journal for ${trade.symbol} - ${trade.side} Trade`);
        setIsEditing(false);
        console.log('ℹ️ No existing journal found for trade:', trade.id); // Debug log
      }
    } catch (error) {
        console.error('Error fetching journal:', error);
    }
  };

  const handleSave = async () => {
    if (!content.trim()) {
      return;
    }

    if (!trade || !trade.id || !user || !user.id) {
      console.error('❌ Cannot save journal: missing required data');
      return;
    }

    setLoading(true);
    try {
      const journalData = {
        trade_id: trade.id,
        user_id: user.id,
        trade_account: trade.trade_accounts?.account_name || trade.trade_account || 'default',
        journal_content: content,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      if (existingJournal && existingJournal.journal_id) {
        // Update existing journal
        const result = await journalService.updateJournal(existingJournal.journal_id, journalData);
        if (result.error) {
          throw new Error(result.error);
        }
        console.log('✅ Journal updated successfully');
      } else {
        // Create new journal
        const result = await journalService.createJournal(journalData);
        if (result.error) {
          throw new Error(result.error);
        }
        // Update the existingJournal with the new data including journal_id
        if (result.data) {
          setExistingJournal(result.data);
        }
        console.log('✅ Journal created successfully');
      }

        onSave && onSave();
        onClose();
    } catch (error) {
      console.error('Error saving journal:', error);
      // You might want to show an error message to the user here
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!existingJournal) return;

    setLoading(true);
    try {
      await journalService.deleteJournal(existingJournal.journal_id);
        onSave && onSave();
        onClose();
    } catch (error) {
      console.error('Error deleting journal:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    // Reset all states when closing
    setContent('');
    setTitle('');
    setExistingJournal(null);
    setIsEditing(false);
    setEditorError(false);
    onClose();
  };

  const handleEditorChange = (content) => {
    setContent(content);
  };

  const handleTextAreaChange = (e) => {
    setContent(e.target.value);
  };

  // Helper function to calculate risk/reward ratio
  const calculateRiskReward = (trade) => {
    if (!trade?.avg_entry_price || !trade?.stop_loss || !trade?.price_target) {
      return 0;
    }
    
    const entryPrice = parseFloat(trade.avg_entry_price);
    const stopLoss = parseFloat(trade.stop_loss);
    const priceTarget = parseFloat(trade.price_target);
    
    if (trade.side?.toUpperCase() === 'BUY' || trade.side?.toUpperCase() === 'LONG') {
      const risk = entryPrice - stopLoss;
      const reward = priceTarget - entryPrice;
      return risk > 0 ? reward / risk : 0;
    } else {
      const risk = stopLoss - entryPrice;
      const reward = entryPrice - priceTarget;
      return risk > 0 ? reward / risk : 0;
    }
  };

  // Helper function to calculate trade duration
  const calculateDuration = (entryDatetime, exitDatetime) => {
    if (!entryDatetime || !exitDatetime) {
      return { duration: 'N/A', durationInMinutes: 0 };
    }
    
    const entry = new Date(entryDatetime);
    const exit = new Date(exitDatetime);
    const diffMs = exit - entry;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffDays > 0) {
      return { duration: `${diffDays}d ${diffHours % 24}h`, durationInMinutes: diffMins };
    } else if (diffHours > 0) {
      return { duration: `${diffHours}h ${diffMins % 60}m`, durationInMinutes: diffMins };
    } else {
      return { duration: `${diffMins}m`, durationInMinutes: diffMins };
    }
  };

  // Render rich text editor or fallback to textarea
  const renderEditor = () => {
    // If TinyMCE is not ready yet, show loading state
    if (!TinyMCELoaded) {
      return (
        <div className="text-center p-4">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading editor...</span>
          </div>
          <div className="mt-2 text-muted">Loading rich text editor...</div>
        </div>
      );
    }
    
    // If TinyMCE is available and loaded, render it
    if (shouldShowEditor()) {
      try {
        return (
          <Editor
            key={`editor-${trade?.id}-${existingJournal?.journal_id || 'new'}`} // Force re-render for different journals
            apiKey={config.tinymce?.apiKey || import.meta.env.VITE_TINYMCE_API_KEY}
            value={content}
            onEditorChange={handleEditorChange}
            init={{
              height: 400,
              menubar: false,
              plugins: [
                // Core editing features
                'anchor', 'autolink', 'charmap', 'codesample', 'emoticons', 'link', 'lists', 'media', 'searchreplace', 'table', 'visualblocks', 'wordcount',
                // Your account includes a free trial of TinyMCE premium features
                // Try the most popular premium features until Aug 25, 2025:
                'checklist', 'mediaembed', 'casechange', 'formatpainter', 'pageembed', 'a11ychecker', 'tinymcespellchecker', 'permanentpen', 'powerpaste', 'advtable', 'advcode', 'advtemplate', 'ai', 'uploadcare', 'mentions', 'tinycomments', 'tableofcontents', 'footnotes', 'mergetags', 'autocorrect', 'typography', 'inlinecss', 'markdown','importword', 'exportword', 'exportpdf'
              ],
              toolbar: 'undo redo | blocks fontfamily fontsize | bold italic underline strikethrough | link media table mergetags | addcomment showcomments | spellcheckdialog a11ycheck typography uploadcare | align lineheight | checklist numlist bullist indent outdent | emoticons charmap | removeformat',
              tinycomments_mode: 'embedded',
              tinycomments_author: 'Author name',
              mergetags_list: [
                { value: 'First.Name', title: 'First Name' },
                { value: 'Email', title: 'Email' },
              ],
              ai_request: (request, respondWith) => respondWith.string(() => Promise.reject('See docs to implement AI Assistant')),
              uploadcare_public_key: '535bbcc50df99de84697',
              content_style: `
                body { 
                  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; 
                  font-size: 14px; 
                  line-height: 1.6;
                  color: #333;
                }
                .mce-content-body {
                  padding: 20px;
                }
              `,
              branding: false,
              elementpath: false,
              resize: false,
              statusbar: false,
              setup: function(editor) {
                // Add custom trading-specific content
                editor.ui.registry.addButton('trading_metrics', {
                  text: '📊 Metrics',
                  onAction: function() {
                    editor.insertContent(`
                      <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 10px 0;">
                        <h4 style="margin: 0 0 10px 0; color: #495057;">📈 Trade Analysis</h4>
                        <ul style="margin: 0; padding-left: 20px;">
                          <li><strong>Entry Strategy:</strong> [Describe your entry reasoning]</li>
                          <li><strong>Risk Management:</strong> [Explain your stop loss and position sizing]</li>
                          <li><strong>Exit Strategy:</strong> [Describe your exit criteria]</li>
                          <li><strong>Lessons Learned:</strong> [What would you do differently?]</li>
                        </ul>
                      </div>
                    `);
                  }
                });
                
                editor.ui.registry.addButton('trading_emotions', {
                  text: '😤 Emotions',
                  onAction: function() {
                    editor.insertContent(`
                      <div style="background: #fff3cd; padding: 15px; border-radius: 8px; margin: 10px 0; border-left: 4px solid #ffc107;">
                        <h4 style="margin: 0 0 10px 0; color: #856404;">😤 Emotional State</h4>
                        <p style="margin: 0;"><strong>During Trade:</strong> [How did you feel?]</p>
                        <p style="margin: 5px 0 0 0;"><strong>After Trade:</strong> [How do you feel now?]</p>
                      </div>
                    `);
                  }
                });
              }
            }}
            onError={(error) => {
              console.error('TinyMCE error:', error);
              setEditorError(true);
            }}
          />
        );
      } catch (error) {
        console.error('Error rendering TinyMCE editor:', error);
        setEditorError(true);
      }
    }

    // Fallback to enhanced textarea
    return (
      <div>
        <TextArea
          value={content}
          onChange={handleTextAreaChange}
          placeholder="Write your trading journal entry here... Include your thoughts, analysis, lessons learned, and future strategies."
          rows={12}
          className="rounded-3"
          style={{
            fontFamily: 'monospace',
            fontSize: '14px',
            lineHeight: '1.6'
          }}
        />
        <div className="small text-muted mt-2">
          <strong>Basic Editor:</strong> Use markdown-style formatting: **bold**, *italic*, `code`, &gt; quotes, - lists
        </div>
        <div className="mt-3 p-3 rounded-3" style={{backgroundColor: '#f8f9fa', border: '1px solid #dee2e6'}}>
          <div className="small text-muted mb-2">Quick Templates:</div>
          <div className="d-flex gap-2 flex-wrap">
            <Button size="small" onClick={() => setContent(content + '\n\n📊 Trade Analysis:\n• Entry Strategy: [Describe your entry reasoning]\n• Risk Management: [Explain your stop loss and position sizing]\n• Exit Strategy: [Describe your exit criteria]\n• Lessons Learned: [What would you do differently?]')}>
              📊 Add Trade Analysis
            </Button>
            <Button size="small" onClick={() => setContent(content + '\n\n😤 Emotional State:\n• During Trade: [How did you feel?]\n• After Trade: [How do you feel now?]')}>
              😤 Add Emotions
            </Button>
          </div>
        </div>
      </div>
    );
  };

  // Additional safety check before rendering
  if (!trade.symbol || !trade.side) {
    console.error('❌ JournalEntry: trade data is incomplete');
    return null;
  }

  return (
    <Modal
      title={
        <div className="d-flex align-items-center">
          <svg className="me-2 text-primary" style={{width: '1.25rem', height: '1.25rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          <span className="fw-semibold">Trade Journal Entry</span>
        </div>
      }
      open={visible}
      onCancel={handleClose}
      footer={null}
      width={900}
      className="journal-modal"
    >
      {/* Trade Summary */}
      <div className="mb-4 p-3 rounded-3" style={{backgroundColor: 'rgba(13, 110, 253, 0.1)', border: '1px solid rgba(13, 110, 253, 0.2)'}}>
        {/* Debug Info - Remove this after fixing */}
        <div className="mb-3 p-2 bg-warning bg-opacity-10 rounded">
          <small className="text-muted">Debug: Trade data received: {JSON.stringify(trade, null, 2)}</small>
        </div>
        
        <div className="row g-3">
          <div className="col-md-2">
            <div className="small text-muted">Symbol</div>
            <div className="fw-semibold">{trade?.symbol || 'N/A'}</div>
          </div>
          <div className="col-md-2">
            <div className="small text-muted">Side</div>
            <div className={`badge ${trade?.side?.toUpperCase() === 'BUY' || trade?.side?.toUpperCase() === 'LONG' ? 'bg-success' : 'bg-danger'} rounded-pill`}>
              {trade?.side || 'N/A'}
            </div>
          </div>
          <div className="col-md-2">
            <div className="small text-muted">P&L</div>
            <div className={`fw-bold ${(trade?.pnl || 0) >= 0 ? 'text-success' : 'text-danger'}`}>
              ${(trade?.pnl || 0).toLocaleString()}
            </div>
          </div>
          <div className="col-md-2">
            <div className="small text-muted">Outcome</div>
            <div className={`badge ${trade?.outcome === 'Profit' ? 'bg-success' : 'bg-danger'} rounded-pill`}>
              {trade?.outcome || 'N/A'}
            </div>
          </div>
          <div className="col-md-2">
            <div className="small text-muted">Risk/Reward</div>
            <div className="fw-semibold">
              {(() => {
                const rr = calculateRiskReward(trade);
                return typeof rr === 'number' ? rr.toFixed(2) : 'N/A';
              })()}
            </div>
          </div>
          <div className="col-md-2">
            <div className="small text-muted">Duration</div>
            <div className="fw-semibold">
              {(() => {
                const durationObj = calculateDuration(trade.time_of_first_entry, trade.time_of_last_exit);
                return durationObj.duration || 'N/A';
              })()}
            </div>
          </div>
        </div>
        
        <div className="row g-3 mt-2">
          <div className="col-md-3">
            <div className="small text-muted">Entry Price</div>
            <div className="fw-semibold">${trade?.avg_entry_price?.toFixed(4) || 'N/A'}</div>
          </div>
          <div className="col-md-3">
            <div className="small text-muted">Exit Price</div>
            <div className="fw-semibold">${trade?.avg_exit_price?.toFixed(4) || 'N/A'}</div>
          </div>
          <div className="col-md-3">
            <div className="small text-muted">Quantity</div>
            <div className="fw-semibold">{trade?.total_entry_stock_amount?.toLocaleString() || 'N/A'}</div>
          </div>
          <div className="col-md-3">
            <div className="small text-muted">Total Value</div>
            <div className="fw-semibold">${trade?.total_buy?.toLocaleString() || 'N/A'}</div>
          </div>
        </div>

        <div className="row g-3 mt-2">
          <div className="col-md-3">
            <div className="small text-muted">Stop Loss</div>
            <div className="fw-semibold text-danger">${trade?.stop_loss?.toFixed(4) || 'N/A'}</div>
          </div>
          <div className="col-md-3">
            <div className="small text-muted">Price Target</div>
            <div className="fw-semibold text-success">${trade?.price_target?.toFixed(4) || 'N/A'}</div>
          </div>
          <div className="col-md-3">
            <div className="small text-muted">Entry Date</div>
            <div className="fw-semibold">
              {trade?.time_of_first_entry ? 
                new Date(trade.time_of_first_entry).toLocaleString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                }) : 'N/A'
              }
            </div>
          </div>
          <div className="col-md-3">
            <div className="small text-muted">Exit Date</div>
            <div className="fw-semibold">
              {trade?.time_of_last_exit ? 
                new Date(trade.time_of_last_exit).toLocaleString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                }) : 'N/A'
              }
            </div>
          </div>
        </div>

        <div className="row g-3 mt-2">
          <div className="col-md-6">
            <div className="small text-muted">Account</div>
            <div className="fw-semibold text-primary">{trade?.trade_accounts?.account_name || 'N/A'}</div>
          </div>
          <div className="col-md-6">
            <div className="small text-muted">Trade ID</div>
            <div className="fw-semibold text-muted">#{trade?.id || 'N/A'}</div>
          </div>
        </div>
      </div>

      {/* Journal Title */}
      <Form.Item label="Journal Title" className="mb-3">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter journal title..."
          className="rounded-3"
        />
      </Form.Item>

      {/* Rich Text Editor or Fallback */}
      <Form.Item label="Journal Content" className="mb-4">
        {renderEditor()}
      </Form.Item>

      {/* Action Buttons */}
      <div className="d-flex justify-content-between">
        <div>
          {existingJournal && (
            <Button
              danger
              onClick={handleDelete} 
              loading={loading}
              className="me-2 rounded-3"
            >
              <svg className="me-1" style={{width: '1rem', height: '1rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete Journal
            </Button>
          )}
        </div>
        
        <div>
          <Button onClick={handleClose} className="me-2 rounded-3">
            Cancel
          </Button>
          <Button
            type="primary"
            onClick={handleSave}
            loading={loading}
            disabled={!content.trim()}
            className="rounded-3"
            style={{
              background: 'linear-gradient(135deg, #0d6efd 0%, #6610f2 100%)',
              border: 'none',
              boxShadow: '0 4px 15px rgba(13, 110, 253, 0.3)'
            }}
          >
            <svg className="me-1" style={{width: '1rem', height: '1rem'}} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            {existingJournal ? 'Update Journal' : 'Save Journal'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}