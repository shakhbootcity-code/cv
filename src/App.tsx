/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef } from "react";
import { GoogleGenAI, Type } from "@google/genai";
import * as mammoth from "mammoth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlusCircle, Trash2, FileText, CheckCircle, XCircle, AlertCircle, Loader2, UploadCloud, File, PlayCircle, Trophy } from "lucide-react";
import Markdown from "react-markdown";

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Translations
const t = {
  en: {
    appTitle: "HR AI Screening System",
    langToggle: "العربية",
    tabReqs: "1. Job Requirements",
    tabUpload: "2. Upload CVs",
    tabResults: "3. Results & Comparison",
    jobReqs: "Job Requirements",
    jobTitle: "Job Title",
    experience: "Experience (Years)",
    age: "Maximum Age",
    languageReq: "Language Required",
    basicReqs: "Basic Requirements",
    addReq: "Add Requirement",
    remove: "Remove",
    uploadTitle: "Upload Candidate CVs",
    uploadDesc: "Upload PDF, Word (.docx), or Image files.",
    clickToUpload: "Click to upload or drag and drop",
    evaluateAll: "Evaluate All Pending",
    evaluating: "Evaluating...",
    cvProfile: "CV Profile Data",
    evalScoring: "Evaluation & Scoring",
    score: "Score",
    recommendation: "Recommendation",
    strengths: "Strengths",
    weaknesses: "Weaknesses",
    reasoning: "Reasoning",
    name: "Name",
    email: "Email",
    phone: "Phone",
    skills: "Skills",
    education: "Education",
    error: "An error occurred.",
    noData: "No CV evaluated yet.",
    hire: "Hire",
    interview: "Interview",
    reject: "Reject",
    reqPlaceholder: "e.g. Bachelor's Degree in Computer Science",
    pending: "Pending",
    done: "Evaluated",
    failed: "Failed",
    top3Summary: "Top 3 Candidates Comparison",
    generateSummary: "Generate Comparison Summary",
    generating: "Generating summary...",
    noSummaryYet: "Click the button above to generate a comparison of the top candidates."
  },
  ar: {
    appTitle: "نظام الموارد البشرية لفرز السير الذاتية",
    langToggle: "English",
    tabReqs: "1. متطلبات الوظيفة",
    tabUpload: "2. رفع السير الذاتية",
    tabResults: "3. النتائج والمقارنة",
    jobReqs: "متطلبات الوظيفة",
    jobTitle: "المسمى الوظيفي",
    experience: "الخبرة (سنوات)",
    age: "الحد الأقصى للعمر",
    languageReq: "اللغة المطلوبة",
    basicReqs: "المتطلبات الأساسية",
    addReq: "إضافة متطلب",
    remove: "إزالة",
    uploadTitle: "رفع سير المرشحين",
    uploadDesc: "قم برفع ملفات PDF أو Word (.docx) أو صور.",
    clickToUpload: "انقر للرفع أو اسحب وأفلت الملفات",
    evaluateAll: "تقييم جميع المعلقين",
    evaluating: "جاري التقييم...",
    cvProfile: "بيانات السيرة الذاتية",
    evalScoring: "التقييم والدرجات",
    score: "النتيجة",
    recommendation: "التوصية",
    strengths: "نقاط القوة",
    weaknesses: "نقاط الضعف",
    reasoning: "الأسباب",
    name: "الاسم",
    email: "البريد الإلكتروني",
    phone: "الهاتف",
    skills: "المهارات",
    education: "التعليم",
    error: "حدث خطأ.",
    noData: "لم يتم تقييم أي سيرة ذاتية بعد.",
    hire: "توظيف",
    interview: "مقابلة",
    reject: "مرفوض",
    reqPlaceholder: "مثال: بكالوريوس في علوم الحاسب",
    pending: "قيد الانتظار",
    done: "تم التقييم",
    failed: "فشل",
    top3Summary: "مقارنة أفضل 3 مرشحين",
    generateSummary: "إنشاء ملخص المقارنة",
    generating: "جاري إنشاء الملخص...",
    noSummaryYet: "انقر على الزر أعلاه لإنشاء مقارنة لأفضل المرشحين."
  }
};

type Lang = "en" | "ar";

interface EvaluationResult {
  profile: {
    name: string;
    email: string;
    phone: string;
    experience_years: number;
    skills: string[];
    education: string;
  };
  evaluation: {
    score: number;
    recommendation: "Hire" | "Interview" | "Reject";
    reasoning: string;
    strengths: string[];
    weaknesses: string[];
  };
}

type CandidateStatus = 'pending' | 'evaluating' | 'done' | 'error';

interface Candidate {
  id: string;
  file: File;
  status: CandidateStatus;
  result?: EvaluationResult;
  error?: string;
}

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [activeTab, setActiveTab] = useState("requirements");
  
  // Job Requirements State
  const [jobTitle, setJobTitle] = useState("");
  const [experience, setExperience] = useState("");
  const [age, setAge] = useState("");
  const [languageReq, setLanguageReq] = useState("");
  const [basicReqs, setBasicReqs] = useState<string[]>([""]);
  
  // Candidates State
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Comparison State
  const [comparisonSummary, setComparisonSummary] = useState<string | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  const texts = t[lang];
  const isRtl = lang === "ar";

  const handleAddReq = () => setBasicReqs([...basicReqs, ""]);
  const handleRemoveReq = (index: number) => {
    const newReqs = [...basicReqs];
    newReqs.splice(index, 1);
    setBasicReqs(newReqs);
  };
  const handleReqChange = (index: number, value: string) => {
    const newReqs = [...basicReqs];
    newReqs[index] = value;
    setBasicReqs(newReqs);
  };

  const toggleLang = () => {
    setLang(lang === "en" ? "ar" : "en");
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newCandidates: Candidate[] = Array.from(e.target.files).map(file => ({
        id: Math.random().toString(36).substring(7),
        file,
        status: 'pending'
      }));
      setCandidates(prev => [...prev, ...newCandidates]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeCandidate = (id: string) => {
    setCandidates(prev => prev.filter(c => c.id !== id));
  };

  const fileToGenerativePart = async (file: File): Promise<any> => {
    if (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || file.name.endsWith(".docx")) {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return { text: `[CV Content from DOCX]:\n${result.value}` };
    } else if (file.type === "application/pdf" || file.type.startsWith("image/")) {
      const base64EncodedDataPromise = new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.readAsDataURL(file);
      });
      const base64 = await base64EncodedDataPromise;
      return {
        inlineData: { data: base64, mimeType: file.type }
      };
    } else {
      const text = await file.text();
      return { text: `[CV Content]:\n${text}` };
    }
  };

  const evaluateCandidate = async (candidateId: string) => {
    setCandidates(prev => prev.map(c => c.id === candidateId ? { ...c, status: 'evaluating', error: undefined } : c));
    
    const candidate = candidates.find(c => c.id === candidateId);
    if (!candidate) return;

    try {
      const filePart = await fileToGenerativePart(candidate.file);
      
      const promptText = `
        You are an expert HR AI Assistant. Your task is to evaluate a candidate's CV against specific job requirements.
        
        Job Requirements:
        - Job Title: ${jobTitle}
        - Required Experience (Years): ${experience}
        - Maximum Age: ${age}
        - Required Language: ${languageReq}
        - Additional Basic Requirements:
        ${basicReqs.filter(r => r.trim() !== "").map(r => `  * ${r}`).join('\n')}
        
        Analyze the attached CV carefully. Extract the candidate's profile data and evaluate how well they match the requirements.
        Provide a score from 0 to 100, a recommendation (Hire, Interview, or Reject), and detailed reasoning, strengths, and weaknesses.
        If the CV is in Arabic, you can still evaluate it and provide the output in the requested JSON format.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: [promptText, filePart],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              profile: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: "Candidate's full name" },
                  email: { type: Type.STRING, description: "Candidate's email address" },
                  phone: { type: Type.STRING, description: "Candidate's phone number" },
                  experience_years: { type: Type.NUMBER, description: "Total years of experience" },
                  skills: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of key skills" },
                  education: { type: Type.STRING, description: "Highest education level or summary" }
                },
                required: ["name", "experience_years", "skills"]
              },
              evaluation: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER, description: "Match score from 0 to 100" },
                  recommendation: { type: Type.STRING, description: "Must be exactly 'Hire', 'Interview', or 'Reject'" },
                  reasoning: { type: Type.STRING, description: "Detailed explanation for the score and recommendation" },
                  strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Candidate's strengths matching the role" },
                  weaknesses: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Candidate's weaknesses or missing requirements" }
                },
                required: ["score", "recommendation", "reasoning", "strengths", "weaknesses"]
              }
            },
            required: ["profile", "evaluation"]
          }
        }
      });

      const jsonStr = response.text?.trim() || "{}";
      const parsedData = JSON.parse(jsonStr) as EvaluationResult;
      
      setCandidates(prev => prev.map(c => c.id === candidateId ? { ...c, status: 'done', result: parsedData } : c));
    } catch (err) {
      console.error("Evaluation error:", err);
      setCandidates(prev => prev.map(c => c.id === candidateId ? { ...c, status: 'error', error: texts.error } : c));
    }
  };

  const evaluateAllPending = async () => {
    const pendingIds = candidates.filter(c => c.status === 'pending').map(c => c.id);
    for (const id of pendingIds) {
      await evaluateCandidate(id);
    }
    setActiveTab("results");
  };

  const generateComparison = async () => {
    const evaluatedCandidates = candidates.filter(c => c.status === 'done' && c.result);
    if (evaluatedCandidates.length === 0) return;

    setIsComparing(true);
    setComparisonSummary(null);

    const topCandidates = [...evaluatedCandidates]
      .sort((a, b) => b.result!.evaluation.score - a.result!.evaluation.score)
      .slice(0, 3);

    try {
      const comparisonPrompt = `
        You are an expert HR AI Assistant. Compare the following top candidates for the position of "${jobTitle}".
        
        Here is the data for the top candidates:
        ${topCandidates.map((c, i) => `
        Candidate ${i + 1}:
        Name: ${c.result!.profile.name}
        Score: ${c.result!.evaluation.score}
        Experience: ${c.result!.profile.experience_years} years
        Strengths: ${c.result!.evaluation.strengths.join(", ")}
        Weaknesses: ${c.result!.evaluation.weaknesses.join(", ")}
        `).join('\n')}

        Provide a concise, easy-to-read summary comparing these candidates, highlighting who is the best fit and why. 
        Format the response in Markdown. Use bullet points and bold text for readability.
        ${lang === 'ar' ? 'Please write the summary in Arabic.' : 'Please write the summary in English.'}
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: comparisonPrompt,
      });

      setComparisonSummary(response.text || "Failed to generate summary.");
    } catch (err) {
      console.error("Comparison error:", err);
      setComparisonSummary("An error occurred while generating the comparison.");
    } finally {
      setIsComparing(false);
    }
  };

  const getRecommendationColor = (rec: string) => {
    switch (rec.toLowerCase()) {
      case 'hire': return 'bg-green-500 hover:bg-green-600';
      case 'interview': return 'bg-yellow-500 hover:bg-yellow-600';
      case 'reject': return 'bg-red-500 hover:bg-red-600';
      default: return 'bg-gray-500';
    }
  };

  const getRecommendationIcon = (rec: string) => {
    switch (rec.toLowerCase()) {
      case 'hire': return <CheckCircle className="w-4 h-4 mr-1" />;
      case 'interview': return <AlertCircle className="w-4 h-4 mr-1" />;
      case 'reject': return <XCircle className="w-4 h-4 mr-1" />;
      default: return null;
    }
  };

  const translateRec = (rec: string) => {
    if (lang === 'en') return rec;
    switch (rec.toLowerCase()) {
      case 'hire': return texts.hire;
      case 'interview': return texts.interview;
      case 'reject': return texts.reject;
      default: return rec;
    }
  };

  const evaluatedCandidates = candidates.filter(c => c.status === 'done' && c.result).sort((a, b) => b.result!.evaluation.score - a.result!.evaluation.score);

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-900 font-sans ${isRtl ? 'dir-rtl' : 'dir-ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-2 rounded-lg">
            <FileText className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-slate-800">{texts.appTitle}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-slate-600">{lang === 'en' ? 'English' : 'العربية'}</span>
          <Switch checked={lang === 'ar'} onCheckedChange={toggleLang} />
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <div className="flex justify-center">
            <TabsList className="grid w-full max-w-2xl grid-cols-3 h-12">
              <TabsTrigger value="requirements" className="text-sm">{texts.tabReqs}</TabsTrigger>
              <TabsTrigger value="upload" className="text-sm">{texts.tabUpload}</TabsTrigger>
              <TabsTrigger value="results" className="text-sm">{texts.tabResults}</TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 1: Requirements */}
          <TabsContent value="requirements" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="max-w-3xl mx-auto shadow-sm border-slate-200">
              <CardHeader className="bg-slate-100/50 border-b border-slate-100 pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  {texts.jobReqs}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="jobTitle">{texts.jobTitle}</Label>
                  <Input 
                    id="jobTitle" 
                    value={jobTitle} 
                    onChange={(e) => setJobTitle(e.target.value)} 
                    placeholder={texts.reqPlaceholder}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="experience">{texts.experience}</Label>
                    <Input 
                      id="experience" 
                      type="number" 
                      value={experience} 
                      onChange={(e) => setExperience(e.target.value)} 
                      placeholder="e.g. 5"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="age">{texts.age}</Label>
                    <Input 
                      id="age" 
                      type="number" 
                      value={age} 
                      onChange={(e) => setAge(e.target.value)} 
                      placeholder="e.g. 35"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="languageReq">{texts.languageReq}</Label>
                  <Input 
                    id="languageReq" 
                    value={languageReq} 
                    onChange={(e) => setLanguageReq(e.target.value)} 
                    placeholder="e.g. English (Fluent), Arabic (Native)"
                  />
                </div>

                <Separator className="my-6" />

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <Label className="text-base">{texts.basicReqs}</Label>
                    <Button variant="outline" size="sm" onClick={handleAddReq} className="h-8 text-xs">
                      <PlusCircle className={`w-3 h-3 ${isRtl ? 'ml-1' : 'mr-1'}`} />
                      {texts.addReq}
                    </Button>
                  </div>
                  
                  {basicReqs.map((req, index) => (
                    <div key={index} className="flex gap-2 items-start">
                      <Input 
                        value={req} 
                        onChange={(e) => handleReqChange(index, e.target.value)} 
                        placeholder={texts.reqPlaceholder}
                        className="flex-1"
                      />
                      {basicReqs.length > 1 && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleRemoveReq(index)}
                          className="text-slate-400 hover:text-red-500 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                
                <div className="pt-4 flex justify-end">
                  <Button onClick={() => setActiveTab("upload")} className="bg-blue-600 hover:bg-blue-700 text-white">
                    Next: Upload CVs
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: Upload CVs */}
          <TabsContent value="upload" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <Card className="lg:col-span-1 shadow-sm border-slate-200 h-fit">
                <CardHeader className="bg-slate-100/50 border-b border-slate-100">
                  <CardTitle className="text-lg">{texts.uploadTitle}</CardTitle>
                  <CardDescription>{texts.uploadDesc}</CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div 
                    className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer flex flex-col items-center justify-center gap-3"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <UploadCloud className="w-10 h-10 text-blue-500" />
                    <p className="text-sm font-medium text-slate-600">{texts.clickToUpload}</p>
                    <input 
                      type="file" 
                      multiple 
                      className="hidden" 
                      ref={fileInputRef}
                      onChange={handleFileSelect}
                      accept=".pdf,.doc,.docx,image/*"
                    />
                  </div>
                  
                  {candidates.filter(c => c.status === 'pending').length > 0 && (
                    <Button 
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white mt-4" 
                      size="lg"
                      onClick={evaluateAllPending}
                    >
                      <PlayCircle className={`w-5 h-5 ${isRtl ? 'ml-2' : 'mr-2'}`} />
                      {texts.evaluateAll} ({candidates.filter(c => c.status === 'pending').length})
                    </Button>
                  )}
                </CardContent>
              </Card>

              <div className="lg:col-span-2 space-y-4">
                <h3 className="text-lg font-semibold text-slate-800">Uploaded Candidates</h3>
                {candidates.length === 0 ? (
                  <div className="h-40 flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                    <FileText className="w-10 h-10 mb-2 text-slate-300" />
                    <p className="text-sm">No files uploaded yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {candidates.map(candidate => (
                      <Card key={candidate.id} className="shadow-sm border-slate-200 overflow-hidden">
                        <div className="p-4 flex items-center justify-between">
                          <div className="flex items-center gap-3 overflow-hidden">
                            <div className="bg-blue-100 p-2 rounded-lg shrink-0">
                              <File className="w-5 h-5 text-blue-600" />
                            </div>
                            <div className="truncate">
                              <p className="text-sm font-medium text-slate-800 truncate" title={candidate.file.name}>
                                {candidate.file.name}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                {candidate.status === 'pending' && <Badge variant="outline" className="text-slate-500">{texts.pending}</Badge>}
                                {candidate.status === 'evaluating' && <Badge variant="secondary" className="bg-blue-100 text-blue-700"><Loader2 className="w-3 h-3 mr-1 animate-spin" /> {texts.evaluating}</Badge>}
                                {candidate.status === 'done' && <Badge className="bg-green-100 text-green-700 hover:bg-green-200 border-none">{texts.done}</Badge>}
                                {candidate.status === 'error' && <Badge variant="destructive">{texts.failed}</Badge>}
                              </div>
                            </div>
                          </div>
                          <Button variant="ghost" size="icon" onClick={() => removeCandidate(candidate.id)} className="text-slate-400 hover:text-red-500 shrink-0">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* TAB 3: Results & Comparison */}
          <TabsContent value="results" className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8">
            
            {/* Top 3 Comparison Section */}
            {evaluatedCandidates.length > 1 && (
              <Card className="shadow-md border-blue-200 bg-blue-50/30 overflow-hidden">
                <CardHeader className="bg-blue-600 text-white flex flex-row items-center justify-between py-4">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-yellow-300" />
                    {texts.top3Summary}
                  </CardTitle>
                  <Button 
                    variant="secondary" 
                    size="sm" 
                    onClick={generateComparison}
                    disabled={isComparing}
                    className="bg-white text-blue-600 hover:bg-blue-50"
                  >
                    {isComparing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    {isComparing ? texts.generating : texts.generateSummary}
                  </Button>
                </CardHeader>
                <CardContent className="p-6">
                  {comparisonSummary ? (
                    <div className="prose prose-slate max-w-none prose-sm md:prose-base">
                      <Markdown>{comparisonSummary}</Markdown>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-slate-500">
                      <p>{texts.noSummaryYet}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Individual Results Grid */}
            <div>
              <h3 className="text-xl font-bold text-slate-800 mb-6">All Evaluated Candidates</h3>
              {evaluatedCandidates.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  <FileText className="w-12 h-12 mb-4 text-slate-300" />
                  <p className="text-lg font-medium">{texts.noData}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {evaluatedCandidates.map((candidate, idx) => {
                    const res = candidate.result!;
                    return (
                      <Card key={candidate.id} className="shadow-sm border-slate-200 flex flex-col h-full hover:shadow-md transition-shadow">
                        <div className="bg-slate-800 text-white px-5 py-4 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-slate-600 flex items-center justify-center text-lg font-bold shrink-0">
                              {res.profile.name ? res.profile.name.charAt(0).toUpperCase() : '?'}
                            </div>
                            <div className="truncate">
                              <h2 className="font-bold truncate" title={res.profile.name}>{res.profile.name || 'Unknown'}</h2>
                              <p className="text-slate-300 text-xs truncate" title={res.profile.email}>{res.profile.email || 'No email'}</p>
                            </div>
                          </div>
                          {idx < 3 && (
                            <Badge className="bg-yellow-500 hover:bg-yellow-600 text-white border-none shrink-0">
                              #{idx + 1}
                            </Badge>
                          )}
                        </div>
                        
                        <CardContent className="p-5 flex-1 flex flex-col">
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                                  <path
                                    className="text-slate-100"
                                    strokeWidth="3"
                                    stroke="currentColor"
                                    fill="none"
                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                  />
                                  <path
                                    className={`${res.evaluation.score >= 75 ? 'text-green-500' : res.evaluation.score >= 50 ? 'text-yellow-500' : 'text-red-500'}`}
                                    strokeDasharray={`${res.evaluation.score}, 100`}
                                    strokeWidth="3"
                                    strokeLinecap="round"
                                    stroke="currentColor"
                                    fill="none"
                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                  />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                  <span className="text-sm font-bold text-slate-800">{res.evaluation.score}</span>
                                </div>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500 uppercase font-semibold">{texts.score}</p>
                                <Badge className={`mt-1 text-xs font-medium flex items-center text-white ${getRecommendationColor(res.evaluation.recommendation)}`}>
                                  {getRecommendationIcon(res.evaluation.recommendation)}
                                  {translateRec(res.evaluation.recommendation)}
                                </Badge>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-xl font-light text-slate-800">{res.profile.experience_years} <span className="text-xs text-slate-500">yrs</span></p>
                            </div>
                          </div>

                          <ScrollArea className="flex-1 h-40 pr-3 mb-4">
                            <div className="space-y-4">
                              <div>
                                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{texts.reasoning}</h4>
                                <p className="text-sm text-slate-700 leading-relaxed">{res.evaluation.reasoning}</p>
                              </div>
                              
                              <div>
                                <h4 className="text-xs font-semibold text-green-600 uppercase tracking-wider flex items-center gap-1 mb-1">
                                  <CheckCircle className="w-3 h-3" /> {texts.strengths}
                                </h4>
                                <ul className="space-y-1">
                                  {res.evaluation.strengths?.slice(0, 3).map((strength, i) => (
                                    <li key={i} className="text-slate-700 text-xs flex items-start gap-1">
                                      <span className="text-green-500 mt-0.5">•</span>
                                      <span>{strength}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </ScrollArea>

                          <div className="mt-auto pt-4 border-t border-slate-100">
                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">{texts.skills}</h4>
                            <div className="flex flex-wrap gap-1">
                              {res.profile.skills?.slice(0, 5).map((skill, i) => (
                                <Badge key={i} variant="secondary" className="bg-slate-100 text-slate-600 text-[10px] font-normal px-1.5 py-0">
                                  {skill}
                                </Badge>
                              ))}
                              {res.profile.skills && res.profile.skills.length > 5 && (
                                <Badge variant="secondary" className="bg-slate-100 text-slate-500 text-[10px] font-normal px-1.5 py-0">
                                  +{res.profile.skills.length - 5}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
