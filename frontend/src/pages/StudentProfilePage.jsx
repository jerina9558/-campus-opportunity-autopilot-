import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2, UserCircle } from 'lucide-react';
import Layout from '../components/Layout';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function StudentProfilePage() {
  const { refreshMe } = useAuth();
  const [form, setForm] = useState({
    studentName: '',
    email: '',
    degree: 'B.Tech',
    department: 'CSE',
    graduationYear: 2027,
    cgpa: '',
    tenthPercentage: '',
    twelfthPercentage: '',
    activeBacklogs: 0,
    technicalSkills: '',
    preferredJobRoles: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/profile')
      .then(({ data }) => {
        if (data.profile) {
          const p = data.profile;
          setForm({
            studentName: p.studentName || '',
            email: p.email || '',
            degree: p.degree || 'B.Tech',
            department: p.department || 'CSE',
            graduationYear: p.graduationYear || 2027,
            cgpa: p.cgpa ?? '',
            tenthPercentage: p.tenthPercentage ?? '',
            twelfthPercentage: p.twelfthPercentage ?? '',
            activeBacklogs: p.activeBacklogs ?? 0,
            technicalSkills: Array.isArray(p.technicalSkills) ? p.technicalSkills.join(', ') : '',
            preferredJobRoles: Array.isArray(p.preferredJobRoles) ? p.preferredJobRoles.join(', ') : '',
          });
        }
      })
      .catch((err) => setError(err.response?.data?.error || 'Failed to load profile.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await api.put('/profile', {
        ...form,
        technicalSkills: form.technicalSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        preferredJobRoles: form.preferredJobRoles
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      await refreshMe();
      setMessage('Academic & technical profile saved! Future eligibility checks will use these values.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Layout title="Student Profile" subtitle="Academic credentials and technical skills">
        <div className="h-96 animate-pulse rounded-xl bg-slate-200" />
      </Layout>
    );
  }

  return (
    <Layout
      title="Student Profile"
      subtitle="Used by the Eligibility Engine and Personalized Preparation Planner"
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <UserCircle className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Academic & Technical Profile</h2>
            <p className="text-xs text-slate-500">
              Keep your CGPA, active backlogs, and skills accurate for deterministic eligibility evaluation.
            </p>
          </div>
        </div>

        {message && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Student Name
              </label>
              <input
                type="text"
                required
                value={form.studentName}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Email
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Degree
              </label>
              <input
                type="text"
                required
                placeholder="B.Tech / B.E. / MCA"
                value={form.degree}
                onChange={(e) => setForm({ ...form, degree: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Department
              </label>
              <input
                type="text"
                required
                placeholder="CSE / IT / ECE"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Graduation Year
              </label>
              <input
                type="number"
                required
                value={form.graduationYear}
                onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                CGPA (out of 10)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                placeholder="e.g. 7.65"
                value={form.cgpa}
                onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                10th Percentage (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                placeholder="e.g. 88.4"
                value={form.tenthPercentage}
                onChange={(e) => setForm({ ...form, tenthPercentage: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                12th Percentage (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                placeholder="e.g. 84.0"
                value={form.twelfthPercentage}
                onChange={(e) => setForm({ ...form, twelfthPercentage: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Active Backlogs
              </label>
              <input
                type="number"
                min="0"
                max="50"
                required
                value={form.activeBacklogs}
                onChange={(e) => setForm({ ...form, activeBacklogs: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Technical Skills (comma-separated)
            </label>
            <input
              type="text"
              placeholder="Java, SQL, JavaScript, React, Git, Data Structures"
              value={form.technicalSkills}
              onChange={(e) => setForm({ ...form, technicalSkills: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Preferred Job Roles (comma-separated)
            </label>
            <input
              type="text"
              placeholder="Software Developer, Backend Engineer"
              value={form.preferredJobRoles}
              onChange={(e) => setForm({ ...form, preferredJobRoles: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving Profile...' : 'Save Academic Profile'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
