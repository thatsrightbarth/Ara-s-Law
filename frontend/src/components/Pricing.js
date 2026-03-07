import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Check, ArrowLeft } from 'lucide-react';
import axios from 'axios';

export default function Pricing({ user }) {
  const navigate = useNavigate();

  const handleUpgrade = async (tier) => {
    try {
      const originUrl = window.location.origin;
      const response = await axios.post('/payments/checkout', null, {
        params: { tier, origin_url: originUrl }
      });
      window.location.href = response.data.url;
    } catch (error) {
      console.error('Checkout failed:', error);
      alert('Checkout failed: ' + (error.response?.data?.detail || 'Unknown error'));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <Button
          onClick={() => navigate('/dashboard')}
          variant="outline"
          className="mb-4 border-amber-400"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>

        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-amber-900 mb-4">Choose Your Plan</h1>
          <p className="text-lg text-amber-800">Build your case with features that fit your needs</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {/* Free Tier */}
          <Card className="border-4 border-gray-400 bg-white/90">
            <CardHeader>
              <CardTitle className="text-2xl text-gray-900">Free</CardTitle>
              <div className="text-4xl font-bold text-gray-900 mt-4">$0</div>
              <p className="text-gray-700">Basic features</p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 mb-6">
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-800">Voice recordings</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-800">GPS check-ins</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-800">Basic exports</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-800">Up to 10 vault entries</span>
                </li>
              </ul>
              <Button 
                disabled
                className="w-full bg-gray-400 text-white"
              >
                Current Plan
              </Button>
            </CardContent>
          </Card>

          {/* Premium Tier */}
          <Card className="border-4 border-amber-600 bg-gradient-to-br from-amber-50 to-orange-50 transform scale-105 shadow-xl">
            <CardHeader>
              <div className="bg-amber-600 text-white text-sm font-bold px-3 py-1 rounded-full w-fit mb-2">
                POPULAR
              </div>
              <CardTitle className="text-2xl text-amber-900">Premium</CardTitle>
              <div className="text-4xl font-bold text-amber-900 mt-4">$9<span className="text-xl">/mo</span></div>
              <p className="text-amber-800">Everything you need</p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 mb-6">
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-amber-900">Everything in Free</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-amber-900">Unlimited vault entries</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-amber-900">AI rebuttals</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-amber-900">Calm streak tracking</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-amber-900">Case Strength analytics</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-amber-900">Advanced PDF exports</span>
                </li>
              </ul>
              <Button 
                onClick={() => handleUpgrade('premium')}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white text-lg py-6"
                data-testid="upgrade-premium-button"
              >
                Upgrade to Premium
              </Button>
            </CardContent>
          </Card>

          {/* White-label Tier */}
          <Card className="border-4 border-purple-600 bg-white/90">
            <CardHeader>
              <CardTitle className="text-2xl text-purple-900">White-label</CardTitle>
              <div className="text-4xl font-bold text-purple-900 mt-4">$99<span className="text-xl">/mo</span></div>
              <p className="text-purple-800">For lawyers & firms</p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 mb-6">
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-purple-900">Everything in Premium</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-purple-900">Custom branding</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-purple-900">Multi-client management</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-purple-900">Priority support</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-purple-900">API access</span>
                </li>
              </ul>
              <Button 
                onClick={() => handleUpgrade('whitelabel')}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white text-lg py-6"
                data-testid="upgrade-whitelabel-button"
              >
                Upgrade to White-label
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}