import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle, Loader } from 'lucide-react';

export default function PaymentSuccess() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [status, setStatus] = useState('checking');
  const [transaction, setTransaction] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (sessionId) {
      pollPaymentStatus();
    }
  }, [sessionId]);

  const pollPaymentStatus = async (attempt = 0) => {
    const maxAttempts = 5;
    
    if (attempt >= maxAttempts) {
      setStatus('timeout');
      return;
    }

    try {
      const response = await axios.get(`/payments/status/${sessionId}`);
      const trans = response.data;
      
      if (trans.payment_status === 'paid') {
        setTransaction(trans);
        setStatus('success');
      } else if (trans.payment_status === 'failed') {
        setStatus('failed');
      } else {
        // Continue polling
        setTimeout(() => pollPaymentStatus(attempt + 1), 2000);
      }
    } catch (error) {
      console.error('Status check failed:', error);
      setStatus('error');
    }
  };

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
        <Card className="border-4 border-amber-400 bg-white/90 max-w-md w-full">
          <CardContent className="pt-12 pb-12 text-center">
            <Loader className="w-16 h-16 text-amber-600 mx-auto mb-4 animate-spin" />
            <h2 className="text-2xl font-bold text-amber-900 mb-2">Processing Payment...</h2>
            <p className="text-amber-700">Please wait while we confirm your payment</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
        <Card className="border-4 border-green-400 bg-white/90 max-w-md w-full">
          <CardHeader>
            <div className="text-center">
              <CheckCircle className="w-20 h-20 text-green-600 mx-auto mb-4" />
              <CardTitle className="text-3xl text-green-900">Payment Successful!</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-green-50 p-4 rounded-lg border-2 border-green-300">
              <p className="text-green-900">
                <strong>Thank you!</strong> Your subscription has been activated.
              </p>
              {transaction && (
                <div className="mt-2 text-sm text-green-800">
                  <p>Plan: <strong className="capitalize">{transaction.tier}</strong></p>
                  <p>Amount: <strong>${transaction.amount}</strong></p>
                </div>
              )}
            </div>

            <Button
              onClick={() => navigate('/dashboard')}
              className="w-full bg-green-600 hover:bg-green-700 text-white text-lg py-6"
            >
              Go to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
      <Card className="border-4 border-red-400 bg-white/90 max-w-md w-full">
        <CardContent className="pt-12 pb-12 text-center">
          <h2 className="text-2xl font-bold text-red-900 mb-2">Payment Issue</h2>
          <p className="text-red-700 mb-6">
            {status === 'failed' ? 'Payment failed. Please try again.' : 'Unable to verify payment status.'}
          </p>
          <Button
            onClick={() => navigate('/pricing')}
            className="w-full bg-red-600 hover:bg-red-700 text-white"
          >
            Try Again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}