import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import LeanQualityResults from '../../components/solver/om/LeanQualityResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import {
  solveOEETEEP,
  solveReliability,
  solveLeanFlow,
  solveFMEAPareto,
  solveCapabilitySPC,
  solveTpmPmSmed,
} from '../../services/om/leanQualityEngine';
import { generateRandomLeanQualityProblem } from '../../services/omProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_OEE = generateRandomLeanQualityProblem('OEE_TEEP');
const DEFAULT_REL = generateRandomLeanQualityProblem('RELIABILITY');
const DEFAULT_LEAN = generateRandomLeanQualityProblem('LEAN_FLOW');
const DEFAULT_FP = generateRandomLeanQualityProblem('FMEA_PARETO');
const DEFAULT_CAP = generateRandomLeanQualityProblem('CAPABILITY_SPC');

const LeanQualitySolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [mode, setMode] = useState('OEE_TEEP');

  // 1. OEE & TEEP
  const [calendarTime, setCalendarTime] = useState(DEFAULT_OEE.calendarTime);
  const [plannedDowntime, setPlannedDowntime] = useState(DEFAULT_OEE.plannedDowntime);
  const [unplannedBreakdowns, setUnplannedBreakdowns] = useState(DEFAULT_OEE.unplannedBreakdowns);
  const [setupChangeover, setSetupChangeover] = useState(DEFAULT_OEE.setupChangeover);
  const [idealCycleTime, setIdealCycleTime] = useState(DEFAULT_OEE.idealCycleTime);
  const [totalUnitsProduced, setTotalUnitsProduced] = useState(DEFAULT_OEE.totalUnitsProduced);
  const [defectReworkUnits, setDefectReworkUnits] = useState(DEFAULT_OEE.defectReworkUnits);
  const [startupRejectUnits, setStartupRejectUnits] = useState(DEFAULT_OEE.startupRejectUnits);

  // 2. Reliability
  const [operatingTime, setOperatingTime] = useState(DEFAULT_REL.operatingTime);
  const [downtime, setDowntime] = useState(DEFAULT_REL.downtime);
  const [numFailures, setNumFailures] = useState(DEFAULT_REL.numFailures);
  const [components, setComponents] = useState(DEFAULT_REL.components);

  // 3. Lean Flow
  const [availableTimePerShift, setAvailableTimePerShift] = useState(DEFAULT_LEAN.availableTimePerShift);
  const [customerDemandPerShift, setCustomerDemandPerShift] = useState(DEFAULT_LEAN.customerDemandPerShift);
  const [dailyDemand, setDailyDemand] = useState(DEFAULT_LEAN.dailyDemand);
  const [leadTimeDays, setLeadTimeDays] = useState(DEFAULT_LEAN.leadTimeDays);
  const [safetyFactorPct, setSafetyFactorPct] = useState(DEFAULT_LEAN.safetyFactorPct);
  const [containerCapacity, setContainerCapacity] = useState(DEFAULT_LEAN.containerCapacity);
  const [processSteps, setProcessSteps] = useState(DEFAULT_LEAN.processSteps);

  // 4. FMEA & Pareto
  const [fmeaSubMode, setFmeaSubMode] = useState('FMEA');
  const [fmeaItems, setFmeaItems] = useState(DEFAULT_FP.fmeaItems);
  const [paretoItems, setParetoItems] = useState(DEFAULT_FP.paretoItems);

  // 5. Capability & SPC
  const [capSubMode, setCapSubMode] = useState('CAPABILITY');
  const [usl, setUsl] = useState(DEFAULT_CAP.usl);
  const [lsl, setLsl] = useState(DEFAULT_CAP.lsl);
  const [processMean, setProcessMean] = useState(DEFAULT_CAP.processMean);
  const [processStdDev, setProcessStdDev] = useState(DEFAULT_CAP.processStdDev);
  const [overallStdDev, setOverallStdDev] = useState('');
  const [chartType, setChartType] = useState('XBAR_R');
  const [subgroupSize, setSubgroupSize] = useState(DEFAULT_CAP.subgroupSize);
  const [subgroups, setSubgroups] = useState(DEFAULT_CAP.subgroups);

  // 6. TPM PM & SMED
  const [tpmSubMode, setTpmSubMode] = useState('PM_WEIBULL');
  const [pmCost, setPmCost] = useState('450');
  const [bdCost, setBdCost] = useState('2800');
  const [scheduledPm, setScheduledPm] = useState('20');
  const [completedPm, setCompletedPm] = useState('18');
  const [weibullBeta, setWeibullBeta] = useState('2.2');
  const [weibullEta, setWeibullEta] = useState('1200');
  const [weibullTime, setWeibullTime] = useState('500');
  const [pmIntervals, setPmIntervals] = useState([
    { interval: '100', failureProb: '0.02' },
    { interval: '200', failureProb: '0.07' },
    { interval: '300', failureProb: '0.16' },
    { interval: '400', failureProb: '0.30' },
  ]);
  const [plannedShiftMin, setPlannedShiftMin] = useState('480');
  const [changeoversPerShift, setChangeoversPerShift] = useState('4');
  const [smedTasks, setSmedTasks] = useState([
    { name: 'Retrieve Die & Tools', beforeMinutes: '12', beforeType: 'INTERNAL', afterMinutes: '10', afterType: 'EXTERNAL' },
    { name: 'Remove Clamps & Old Die', beforeMinutes: '14', beforeType: 'INTERNAL', afterMinutes: '6', afterType: 'INTERNAL' },
    { name: 'Load & Align New Die', beforeMinutes: '16', beforeType: 'INTERNAL', afterMinutes: '7', afterType: 'INTERNAL' },
    { name: 'First-Article Check', beforeMinutes: '10', beforeType: 'INTERNAL', afterMinutes: '4', afterType: 'INTERNAL' },
  ]);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const buildModel = (mOverride = mode) => ({
    mode: mOverride,
    calendarTime,
    plannedDowntime,
    unplannedBreakdowns,
    setupChangeover,
    idealCycleTime,
    totalUnitsProduced,
    defectReworkUnits,
    startupRejectUnits,
    operatingTime,
    downtime,
    numFailures,
    components,
    availableTimePerShift,
    customerDemandPerShift,
    dailyDemand,
    leadTimeDays,
    safetyFactorPct,
    containerCapacity,
    processSteps,
    fmeaSubMode,
    fmeaItems,
    paretoItems,
    capSubMode,
    usl,
    lsl,
    processMean,
    processStdDev,
    overallStdDev,
    chartType,
    subgroupSize,
    subgroups,
    tpmSubMode,
    pmCost,
    bdCost,
    scheduledPm,
    completedPm,
    weibullBeta,
    weibullEta,
    weibullTime,
    pmIntervals,
    plannedShiftMin,
    changeoversPerShift,
    smedTasks,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('LQ', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    let res;
    if (payload.mode === 'RELIABILITY') {
      res = solveReliability({
        operatingTime: payload.operatingTime,
        downtime: payload.downtime,
        numFailures: payload.numFailures,
        components: payload.components,
      });
    } else if (payload.mode === 'LEAN_FLOW') {
      res = solveLeanFlow({
        availableTimePerShift: payload.availableTimePerShift,
        customerDemandPerShift: payload.customerDemandPerShift,
        dailyDemand: payload.dailyDemand,
        leadTimeDays: payload.leadTimeDays,
        safetyFactorPct: payload.safetyFactorPct,
        containerCapacity: payload.containerCapacity,
        processSteps: payload.processSteps,
      });
    } else if (payload.mode === 'FMEA_PARETO') {
      res = solveFMEAPareto({
        subMode: payload.fmeaSubMode,
        fmeaItems: payload.fmeaItems,
        paretoItems: payload.paretoItems,
      });
    } else if (payload.mode === 'CAPABILITY_SPC') {
      res = solveCapabilitySPC({
        subMode: payload.capSubMode,
        usl: payload.usl,
        lsl: payload.lsl,
        processMean: payload.processMean,
        processStdDev: payload.processStdDev,
        overallStdDev: payload.overallStdDev,
        chartType: payload.chartType,
        subgroupSize: payload.subgroupSize,
        subgroups: payload.subgroups,
      });
    } else if (payload.mode === 'TPM_PM_SMED') {
      res = solveTpmPmSmed({
        subMode: payload.tpmSubMode,
        pmCost: payload.pmCost,
        bdCost: payload.bdCost,
        scheduledPm: payload.scheduledPm,
        completedPm: payload.completedPm,
        weibullBeta: payload.weibullBeta,
        weibullEta: payload.weibullEta,
        weibullTime: payload.weibullTime,
        pmIntervals: payload.pmIntervals,
        plannedShiftMin: payload.plannedShiftMin,
        changeoversPerShift: payload.changeoversPerShift,
        smedTasks: payload.smedTasks,
      });
    } else {
      res = solveOEETEEP({
        calendarTime: payload.calendarTime,
        plannedDowntime: payload.plannedDowntime,
        unplannedBreakdowns: payload.unplannedBreakdowns,
        setupChangeover: payload.setupChangeover,
        idealCycleTime: payload.idealCycleTime,
        totalUnitsProduced: payload.totalUnitsProduced,
        defectReworkUnits: payload.defectReworkUnits,
        startupRejectUnits: payload.startupRejectUnits,
      });
    }

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('LQ', {
      title: `LEAN, MAINTENANCE & QUALITY (${res.mode})`,
      method: res.mode,
      model: payload,
    });
  };

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchive = isPastDailyDate(location.state.archiveDateKey) ? location.state.archiveDateKey : null;
      verifiedArchiveDateKeyRef.current = validArchive;

      if (m.mode) setMode(m.mode);
      if (m.calendarTime !== undefined) setCalendarTime(String(m.calendarTime));
      if (m.plannedDowntime !== undefined) setPlannedDowntime(String(m.plannedDowntime));
      if (m.unplannedBreakdowns !== undefined) setUnplannedBreakdowns(String(m.unplannedBreakdowns));
      if (m.setupChangeover !== undefined) setSetupChangeover(String(m.setupChangeover));
      if (m.idealCycleTime !== undefined) setIdealCycleTime(String(m.idealCycleTime));
      if (m.totalUnitsProduced !== undefined) setTotalUnitsProduced(String(m.totalUnitsProduced));
      if (m.defectReworkUnits !== undefined) setDefectReworkUnits(String(m.defectReworkUnits));
      if (m.startupRejectUnits !== undefined) setStartupRejectUnits(String(m.startupRejectUnits));
      if (m.operatingTime !== undefined) setOperatingTime(String(m.operatingTime));
      if (m.downtime !== undefined) setDowntime(String(m.downtime));
      if (m.numFailures !== undefined) setNumFailures(String(m.numFailures));
      if (Array.isArray(m.components)) setComponents(m.components);
      if (m.availableTimePerShift !== undefined) setAvailableTimePerShift(String(m.availableTimePerShift));
      if (m.customerDemandPerShift !== undefined) setCustomerDemandPerShift(String(m.customerDemandPerShift));
      if (m.dailyDemand !== undefined) setDailyDemand(String(m.dailyDemand));
      if (m.leadTimeDays !== undefined) setLeadTimeDays(String(m.leadTimeDays));
      if (m.safetyFactorPct !== undefined) setSafetyFactorPct(String(m.safetyFactorPct));
      if (m.containerCapacity !== undefined) setContainerCapacity(String(m.containerCapacity));
      if (Array.isArray(m.processSteps)) setProcessSteps(m.processSteps);
      if (m.fmeaSubMode) setFmeaSubMode(m.fmeaSubMode);
      if (Array.isArray(m.fmeaItems)) setFmeaItems(m.fmeaItems);
      if (Array.isArray(m.paretoItems)) setParetoItems(m.paretoItems);
      if (m.capSubMode) setCapSubMode(m.capSubMode);
      if (m.usl !== undefined) setUsl(String(m.usl));
      if (m.lsl !== undefined) setLsl(String(m.lsl));
      if (m.processMean !== undefined) setProcessMean(String(m.processMean));
      if (m.processStdDev !== undefined) setProcessStdDev(String(m.processStdDev));
      if (m.overallStdDev !== undefined) setOverallStdDev(String(m.overallStdDev));
      if (m.chartType) setChartType(m.chartType);
      if (m.subgroupSize !== undefined) setSubgroupSize(String(m.subgroupSize));
      if (Array.isArray(m.subgroups)) setSubgroups(m.subgroups);
      if (m.tpmSubMode) setTpmSubMode(m.tpmSubMode);
      if (m.pmCost !== undefined) setPmCost(String(m.pmCost));
      if (m.bdCost !== undefined) setBdCost(String(m.bdCost));
      if (m.scheduledPm !== undefined) setScheduledPm(String(m.scheduledPm));
      if (m.completedPm !== undefined) setCompletedPm(String(m.completedPm));
      if (m.weibullBeta !== undefined) setWeibullBeta(String(m.weibullBeta));
      if (m.weibullEta !== undefined) setWeibullEta(String(m.weibullEta));
      if (m.weibullTime !== undefined) setWeibullTime(String(m.weibullTime));
      if (Array.isArray(m.pmIntervals)) setPmIntervals(m.pmIntervals);
      if (m.plannedShiftMin !== undefined) setPlannedShiftMin(String(m.plannedShiftMin));
      if (m.changeoversPerShift !== undefined) setChangeoversPerShift(String(m.changeoversPerShift));
      if (Array.isArray(m.smedTasks)) setSmedTasks(m.smedTasks);

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomLeanQualityProblem(mode);
    if (mode === 'RELIABILITY') {
      setOperatingTime(p.operatingTime);
      setDowntime(p.downtime);
      setNumFailures(p.numFailures);
      setComponents(p.components);
    } else if (mode === 'LEAN_FLOW') {
      setCustomerDemandPerShift(p.customerDemandPerShift);
      setProcessSteps(p.processSteps);
    } else if (mode === 'FMEA_PARETO') {
      setFmeaItems(p.fmeaItems);
      setParetoItems(p.paretoItems);
    } else if (mode === 'CAPABILITY_SPC') {
      setProcessMean(p.processMean);
      setProcessStdDev(p.processStdDev);
      setSubgroups(p.subgroups);
    } else if (mode === 'TPM_PM_SMED') {
      if (tpmSubMode === 'SMED') {
        setSmedTasks([
          { name: 'Pre-Stage Fixture', beforeMinutes: String(8 + Math.floor(Math.random() * 8)), beforeType: 'INTERNAL', afterMinutes: '6', afterType: 'EXTERNAL' },
          { name: 'Swap Tooling', beforeMinutes: String(12 + Math.floor(Math.random() * 10)), beforeType: 'INTERNAL', afterMinutes: '5', afterType: 'INTERNAL' },
          { name: 'Calibrate Sensor', beforeMinutes: String(7 + Math.floor(Math.random() * 6)), beforeType: 'INTERNAL', afterMinutes: '3', afterType: 'INTERNAL' },
        ]);
      } else {
        setPmCost(String(350 + Math.floor(Math.random() * 200)));
        setBdCost(String(2200 + Math.floor(Math.random() * 1200)));
        setWeibullBeta((1.6 + Math.random() * 1.4).toFixed(1));
      }
    } else {
      setUnplannedBreakdowns(p.unplannedBreakdowns);
      setSetupChangeover(p.setupChangeover);
      setTotalUnitsProduced(p.totalUnitsProduced);
      setDefectReworkUnits(p.defectReworkUnits);
      setStartupRejectUnits(p.startupRejectUnits);
    }
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (mode === 'RELIABILITY') {
      setOperatingTime('');
      setDowntime('');
      setNumFailures('');
      setComponents([{ name: 'C1', reliability: '' }, { name: 'C2', reliability: '' }]);
    } else if (mode === 'LEAN_FLOW') {
      setAvailableTimePerShift('');
      setCustomerDemandPerShift('');
      setDailyDemand('');
      setLeadTimeDays('');
      setSafetyFactorPct('10');
      setContainerCapacity('');
      setProcessSteps([{ step: 'STEP 1', vaTime: '', nvaTime: '', fpyPct: '100' }]);
    } else if (mode === 'FMEA_PARETO') {
      if (fmeaSubMode === 'PARETO') {
        setParetoItems([{ cause: 'CAUSE 1', frequency: '' }, { cause: 'CAUSE 2', frequency: '' }]);
      } else {
        setFmeaItems([{ failureMode: 'MODE 1', severity: '', occurrence: '', detection: '' }]);
      }
    } else if (mode === 'CAPABILITY_SPC') {
      setUsl('');
      setLsl('');
      setProcessMean('');
      setProcessStdDev('');
      setOverallStdDev('');
      setSubgroups([{ label: 'S1', mean: '', range: '', value: '', defectives: '', n: '100' }, { label: 'S2', mean: '', range: '', value: '', defectives: '', n: '100' }]);
    } else if (mode === 'TPM_PM_SMED') {
      if (tpmSubMode === 'SMED') {
        setPlannedShiftMin('480');
        setChangeoversPerShift('4');
        setSmedTasks([
          { name: 'Task 1', beforeMinutes: '10', beforeType: 'INTERNAL', afterMinutes: '8', afterType: 'EXTERNAL' },
          { name: 'Task 2', beforeMinutes: '12', beforeType: 'INTERNAL', afterMinutes: '6', afterType: 'INTERNAL' },
        ]);
      } else {
        setPmCost('450');
        setBdCost('2800');
        setScheduledPm('20');
        setCompletedPm('18');
        setWeibullBeta('2.2');
        setWeibullEta('1200');
        setWeibullTime('500');
        setPmIntervals([
          { interval: '100', failureProb: '0.02' },
          { interval: '200', failureProb: '0.07' },
          { interval: '300', failureProb: '0.16' },
          { interval: '400', failureProb: '0.30' },
        ]);
      }
    } else {
      setCalendarTime('');
      setPlannedDowntime('0');
      setUnplannedBreakdowns('0');
      setSetupChangeover('0');
      setIdealCycleTime('');
      setTotalUnitsProduced('');
      setDefectReworkUnits('0');
      setStartupRejectUnits('0');
    }
  };

  return (
    <OR2SolverPageShell
      title="LEAN, TOTAL PRODUCTIVE MAINTENANCE & QUALITY SOLVER"
      backTo="/solver"
      backLabel="RETURN TO SOLVER SELECTION"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleReset}
      onSolve={() => executeSolve(buildModel())}
      errorMsg={errorMsg}
      toolbarLeft={
        <>
          <select value={mode} onChange={(e) => { setMode(e.target.value); setErrorMsg(null); }} className="pill-select">
            <option value="OEE_TEEP">EQUIPMENT EFFECTIVENESS & LOSSES</option>
            <option value="RELIABILITY">RELIABILITY & AVAILABILITY</option>
            <option value="LEAN_FLOW">LEAN FLOW & KANBAN</option>
            <option value="FMEA_PARETO">FAILURE MODE & PARETO ANALYSIS</option>
            <option value="CAPABILITY_SPC">PROCESS CAPABILITY & CONTROL CHARTS</option>
            <option value="TPM_PM_SMED">TPM PM &amp; SMED CHANGEOVER</option>
          </select>
          {mode === 'TPM_PM_SMED' && (
            <select value={tpmSubMode} onChange={(e) => setTpmSubMode(e.target.value)} className="pill-select">
              <option value="PM_WEIBULL">PM COST &amp; WEIBULL RELIABILITY</option>
              <option value="SMED">SMED CHANGEOVER ANALYSIS</option>
            </select>
          )}
          {mode === 'FMEA_PARETO' && (
            <select value={fmeaSubMode} onChange={(e) => setFmeaSubMode(e.target.value)} className="pill-select">
              <option value="FMEA">FAILURE MODE & EFFECTS ANALYSIS</option>
              <option value="PARETO">PARETO (80/20) ANALYSIS</option>
            </select>
          )}
          {mode === 'CAPABILITY_SPC' && (
            <>
              <select value={capSubMode} onChange={(e) => setCapSubMode(e.target.value)} className="pill-select">
                <option value="CAPABILITY">PROCESS CAPABILITY INDICES</option>
                <option value="SPC">STATISTICAL PROCESS CONTROL CHARTS</option>
              </select>
              {capSubMode === 'SPC' && (
                <select value={chartType} onChange={(e) => setChartType(e.target.value)} className="pill-select">
                  <option value="XBAR_R">VARIABLES X-BAR & RANGE CHART</option>
                  <option value="I_MR">INDIVIDUALS &amp; MOVING RANGE (I–MR)</option>
                  <option value="P_CHART">ATTRIBUTE PROPORTION DEFECTIVE CHART</option>
                  <option value="C_CHART">ATTRIBUTE DEFECT COUNT CHART</option>
                  <option value="U_CHART">ATTRIBUTE DEFECTS PER UNIT (u-CHART)</option>
                </select>
              )}
            </>
          )}
        </>
      }
      resultsView={<LeanQualityResults results={results} onReset={() => setResults(null)} />}
    >
      {mode === 'OEE_TEEP' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '10px' }}>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>TOTAL CALENDAR TIME (MIN)<input type="number" min="1" step="any" value={calendarTime} onChange={(e) => setCalendarTime(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>PLANNED DOWNTIME (MIN)<input type="number" min="0" step="any" value={plannedDowntime} onChange={(e) => setPlannedDowntime(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>UNPLANNED BREAKDOWNS (MIN)<input type="number" min="0" step="any" value={unplannedBreakdowns} onChange={(e) => setUnplannedBreakdowns(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>SETUP & CHANGEOVER (MIN)<input type="number" min="0" step="any" value={setupChangeover} onChange={(e) => setSetupChangeover(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>IDEAL CYCLE TIME (MIN / UNIT)<input type="number" min="0.01" step="any" value={idealCycleTime} onChange={(e) => setIdealCycleTime(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>TOTAL UNITS PRODUCED<input type="number" min="0" step="any" value={totalUnitsProduced} onChange={(e) => setTotalUnitsProduced(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>DEFECT & REWORK UNITS<input type="number" min="0" step="any" value={defectReworkUnits} onChange={(e) => setDefectReworkUnits(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>STARTUP REJECT UNITS<input type="number" min="0" step="any" value={startupRejectUnits} onChange={(e) => setStartupRejectUnits(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
        </div>
      )}

      {mode === 'RELIABILITY' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>OPERATING TIME<input type="number" min="1" step="any" value={operatingTime} onChange={(e) => setOperatingTime(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>TOTAL REPAIR DOWNTIME<input type="number" min="0" step="any" value={downtime} onChange={(e) => setDowntime(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>NUMBER OF FAILURES<input type="number" min="1" step="any" value={numFailures} onChange={(e) => setNumFailures(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => components.length < 10 && setComponents((p) => [...p, { name: `C${p.length + 1}`, reliability: '0.95' }])}>+ ADD COMPONENT</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>COMPONENT</th><th>RELIABILITY (0 &lt; R ≤ 1)</th><th>DEL</th></tr></thead>
              <tbody>
                {components.map((c, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={c.name} onChange={(e) => setComponents((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} className="pill-input" style={{ width: '130px' }} /></td>
                    <td><input type="number" min="0.001" max="1" step="0.01" value={c.reliability} onChange={(e) => setComponents((p) => p.map((x, i) => (i === idx ? { ...x, reliability: e.target.value } : x)))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => components.length > 1 && setComponents((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'LEAN_FLOW' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>SHIFT AVAILABLE TIME (MIN)<input type="number" min="1" step="any" value={availableTimePerShift} onChange={(e) => setAvailableTimePerShift(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>SHIFT CUSTOMER DEMAND<input type="number" min="1" step="any" value={customerDemandPerShift} onChange={(e) => setCustomerDemandPerShift(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>KANBAN DAILY DEMAND (D)<input type="number" min="1" step="any" value={dailyDemand} onChange={(e) => setDailyDemand(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>LEAD TIME (DAYS L)<input type="number" min="0.1" step="any" value={leadTimeDays} onChange={(e) => setLeadTimeDays(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>SAFETY FACTOR (% S)<input type="number" min="0" step="any" value={safetyFactorPct} onChange={(e) => setSafetyFactorPct(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>CONTAINER CAPACITY (C)<input type="number" min="1" step="any" value={containerCapacity} onChange={(e) => setContainerCapacity(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => processSteps.length < 10 && setProcessSteps((p) => [...p, { step: `STEP ${p.length + 1}`, vaTime: '10', nvaTime: '60', fpyPct: '98' }])}>+ ADD PROCESS STEP</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>PROCESS STEP</th><th>VALUE-ADDED TIME</th><th>NON-VALUE-ADDED TIME</th><th>FIRST-PASS YIELD %</th><th>DEL</th></tr></thead>
              <tbody>
                {processSteps.map((s, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={s.step} onChange={(e) => setProcessSteps((p) => p.map((x, i) => (i === idx ? { ...x, step: e.target.value } : x)))} className="pill-input" style={{ width: '125px' }} /></td>
                    <td><input type="number" min="0" step="any" value={s.vaTime} onChange={(e) => setProcessSteps((p) => p.map((x, i) => (i === idx ? { ...x, vaTime: e.target.value } : x)))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="0" step="any" value={s.nvaTime} onChange={(e) => setProcessSteps((p) => p.map((x, i) => (i === idx ? { ...x, nvaTime: e.target.value } : x)))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="1" max="100" step="any" value={s.fpyPct} onChange={(e) => setProcessSteps((p) => p.map((x, i) => (i === idx ? { ...x, fpyPct: e.target.value } : x)))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => processSteps.length > 1 && setProcessSteps((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'FMEA_PARETO' && fmeaSubMode === 'FMEA' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => fmeaItems.length < 12 && setFmeaItems((p) => [...p, { failureMode: `FAILURE ${p.length + 1}`, severity: '5', occurrence: '4', detection: '4' }])}>+ ADD FAILURE MODE</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>FAILURE MODE</th><th>SEVERITY (1–10)</th><th>OCCURRENCE (1–10)</th><th>DETECTION (1–10)</th><th>DEL</th></tr></thead>
              <tbody>
                {fmeaItems.map((it, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={it.failureMode} onChange={(e) => setFmeaItems((p) => p.map((x, i) => (i === idx ? { ...x, failureMode: e.target.value } : x)))} className="pill-input" style={{ width: '160px' }} /></td>
                    <td><input type="number" min="1" max="10" value={it.severity} onChange={(e) => setFmeaItems((p) => p.map((x, i) => (i === idx ? { ...x, severity: e.target.value } : x)))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="1" max="10" value={it.occurrence} onChange={(e) => setFmeaItems((p) => p.map((x, i) => (i === idx ? { ...x, occurrence: e.target.value } : x)))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="1" max="10" value={it.detection} onChange={(e) => setFmeaItems((p) => p.map((x, i) => (i === idx ? { ...x, detection: e.target.value } : x)))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => fmeaItems.length > 1 && setFmeaItems((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'FMEA_PARETO' && fmeaSubMode === 'PARETO' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => paretoItems.length < 12 && setParetoItems((p) => [...p, { cause: `CAUSE ${p.length + 1}`, frequency: '10' }])}>+ ADD CAUSE</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>DEFECT / CAUSE CATEGORY</th><th>FREQUENCY COUNT</th><th>DEL</th></tr></thead>
              <tbody>
                {paretoItems.map((it, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={it.cause} onChange={(e) => setParetoItems((p) => p.map((x, i) => (i === idx ? { ...x, cause: e.target.value } : x)))} className="pill-input" style={{ width: '175px' }} /></td>
                    <td><input type="number" min="0" step="any" value={it.frequency} onChange={(e) => setParetoItems((p) => p.map((x, i) => (i === idx ? { ...x, frequency: e.target.value } : x)))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => paretoItems.length > 2 && setParetoItems((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'CAPABILITY_SPC' && capSubMode === 'CAPABILITY' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '10px' }}>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>LOWER SPECIFICATION LIMIT (LSL)<input type="number" step="any" value={lsl} onChange={(e) => setLsl(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>UPPER SPECIFICATION LIMIT (USL)<input type="number" step="any" value={usl} onChange={(e) => setUsl(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>PROCESS MEAN (μ)<input type="number" step="any" value={processMean} onChange={(e) => setProcessMean(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>PROCESS STD DEVIATION (σ<sub>within</sub>)<input type="number" min="0.0001" step="any" value={processStdDev} onChange={(e) => setProcessStdDev(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>OVERALL STD DEV (σ<sub>overall</sub>, opt. for P<sub>p</sub>/P<sub>pk</sub>)<input type="number" min="0.0001" step="any" placeholder="Optional" value={overallStdDev} onChange={(e) => setOverallStdDev(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
        </div>
      )}

      {mode === 'CAPABILITY_SPC' && capSubMode === 'SPC' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            {(chartType === 'XBAR_R' || chartType === 'P_CHART') && (
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                {chartType === 'XBAR_R' ? 'SUBGROUP SIZE (n = 2..10):' : 'CONSTANT SAMPLE SIZE (n):'}
                <input type="number" min={chartType === 'XBAR_R' ? 2 : 1} max={chartType === 'XBAR_R' ? 10 : 5000} value={subgroupSize} onChange={(e) => setSubgroupSize(e.target.value)} className="pill-input" style={{ width: '78px', marginLeft: '6px', textAlign: 'center' }} />
              </label>
            )}
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px', marginLeft: 'auto' }} onClick={() => subgroups.length < 20 && setSubgroups((p) => [...p, { label: `S${p.length + 1}`, mean: '50.0', range: '1.0', value: '50.0', defectives: '2', n: '100' }])}>+ ADD SUBGROUP</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  <th>{chartType === 'U_CHART' ? 'LOT' : chartType === 'I_MR' ? 'OBS' : 'SUBGROUP'}</th>
                  {chartType === 'XBAR_R' ? (
                    <>
                      <th>SUBGROUP MEAN (X̄)</th>
                      <th>SUBGROUP RANGE (R)</th>
                    </>
                  ) : chartType === 'I_MR' ? (
                    <th>INDIVIDUAL VALUE (X)</th>
                  ) : chartType === 'U_CHART' ? (
                    <>
                      <th>DEFECTS (cᵢ)</th>
                      <th>SAMPLE SIZE (nᵢ)</th>
                    </>
                  ) : (
                    <th>{chartType === 'P_CHART' ? 'DEFECTIVE UNITS' : 'DEFECT COUNT (c)'}</th>
                  )}
                  <th>DEL</th>
                </tr>
              </thead>
              <tbody>
                {subgroups.map((sg, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={sg.label} onChange={(e) => setSubgroups((p) => p.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                    {chartType === 'XBAR_R' ? (
                      <>
                        <td><input type="number" step="any" value={sg.mean} onChange={(e) => setSubgroups((p) => p.map((x, i) => (i === idx ? { ...x, mean: e.target.value } : x)))} className="pill-input" style={{ width: '105px', textAlign: 'center' }} /></td>
                        <td><input type="number" min="0" step="any" value={sg.range} onChange={(e) => setSubgroups((p) => p.map((x, i) => (i === idx ? { ...x, range: e.target.value } : x)))} className="pill-input" style={{ width: '105px', textAlign: 'center' }} /></td>
                      </>
                    ) : chartType === 'I_MR' ? (
                      <td><input type="number" step="any" value={sg.value ?? sg.mean ?? ''} onChange={(e) => setSubgroups((p) => p.map((x, i) => (i === idx ? { ...x, value: e.target.value, mean: e.target.value } : x)))} className="pill-input" style={{ width: '115px', textAlign: 'center' }} /></td>
                    ) : chartType === 'U_CHART' ? (
                      <>
                        <td><input type="number" min="0" step="1" value={sg.defectives ?? sg.count ?? ''} onChange={(e) => setSubgroups((p) => p.map((x, i) => (i === idx ? { ...x, defectives: e.target.value } : x)))} className="pill-input" style={{ width: '100px', textAlign: 'center' }} /></td>
                        <td><input type="number" min="1" step="1" value={sg.n ?? subgroupSize ?? '100'} onChange={(e) => setSubgroups((p) => p.map((x, i) => (i === idx ? { ...x, n: e.target.value } : x)))} className="pill-input" style={{ width: '100px', textAlign: 'center' }} /></td>
                      </>
                    ) : (
                      <td><input type="number" min="0" step="1" value={sg.defectives ?? sg.count ?? ''} onChange={(e) => setSubgroups((p) => p.map((x, i) => (i === idx ? { ...x, defectives: e.target.value } : x)))} className="pill-input" style={{ width: '120px', textAlign: 'center' }} /></td>
                    )}
                    <td><button type="button" className="row-del-btn" onClick={() => subgroups.length > 2 && setSubgroups((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'TPM_PM_SMED' && tpmSubMode === 'PM_WEIBULL' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>PLANNED PM COST ($)<input type="number" min="0" step="any" value={pmCost} onChange={(e) => setPmCost(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>BREAKDOWN COST ($)<input type="number" min="0" step="any" value={bdCost} onChange={(e) => setBdCost(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>SCHEDULED PMs<input type="number" min="1" step="1" value={scheduledPm} onChange={(e) => setScheduledPm(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>COMPLETED PMs<input type="number" min="0" step="1" value={completedPm} onChange={(e) => setCompletedPm(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>WEIBULL β (SHAPE, opt.)<input type="number" min="0.1" step="0.1" value={weibullBeta} onChange={(e) => setWeibullBeta(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>WEIBULL η (SCALE, opt.)<input type="number" min="1" step="any" value={weibullEta} onChange={(e) => setWeibullEta(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>MISSION TIME t (opt.)<input type="number" min="0" step="any" value={weibullTime} onChange={(e) => setWeibullTime(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => pmIntervals.length < 10 && setPmIntervals((p) => [...p, { interval: String((p.length + 1) * 100), failureProb: '0.2' }])}>+ ADD INTERVAL</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>PM INTERVAL (T)</th><th>FAILURE PROB (0–1)</th><th>DEL</th></tr></thead>
              <tbody>
                {pmIntervals.map((it, idx) => (
                  <tr key={idx}>
                    <td><input type="number" min="1" step="any" value={it.interval} onChange={(e) => setPmIntervals((p) => p.map((x, i) => (i === idx ? { ...x, interval: e.target.value } : x)))} className="pill-input" style={{ width: '115px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="0" max="1" step="0.01" value={it.failureProb} onChange={(e) => setPmIntervals((p) => p.map((x, i) => (i === idx ? { ...x, failureProb: e.target.value } : x)))} className="pill-input" style={{ width: '115px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => pmIntervals.length > 1 && setPmIntervals((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'TPM_PM_SMED' && tpmSubMode === 'SMED' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '10px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>PLANNED SHIFT TIME (MIN)<input type="number" min="1" step="any" value={plannedShiftMin} onChange={(e) => setPlannedShiftMin(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>CHANGEOVERS / SHIFT<input type="number" min="1" step="1" value={changeoversPerShift} onChange={(e) => setChangeoversPerShift(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => smedTasks.length < 12 && setSmedTasks((p) => [...p, { name: `Task ${p.length + 1}`, beforeMinutes: '8', beforeType: 'INTERNAL', afterMinutes: '5', afterType: 'EXTERNAL' }])}>+ ADD TASK</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>TASK</th><th>BEFORE (MIN)</th><th>BEFORE TYPE</th><th>AFTER (MIN)</th><th>AFTER TYPE</th><th>DEL</th></tr></thead>
              <tbody>
                {smedTasks.map((t, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={t.name} onChange={(e) => setSmedTasks((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} className="pill-input" style={{ width: '155px' }} /></td>
                    <td><input type="number" min="0" step="any" value={t.beforeMinutes} onChange={(e) => setSmedTasks((p) => p.map((x, i) => (i === idx ? { ...x, beforeMinutes: e.target.value } : x)))} className="pill-input" style={{ width: '75px', textAlign: 'center' }} /></td>
                    <td>
                      <select value={t.beforeType} onChange={(e) => setSmedTasks((p) => p.map((x, i) => (i === idx ? { ...x, beforeType: e.target.value } : x)))} className="pill-select">
                        <option value="INTERNAL">INTERNAL</option>
                        <option value="EXTERNAL">EXTERNAL</option>
                      </select>
                    </td>
                    <td><input type="number" min="0" step="any" value={t.afterMinutes} onChange={(e) => setSmedTasks((p) => p.map((x, i) => (i === idx ? { ...x, afterMinutes: e.target.value } : x)))} className="pill-input" style={{ width: '75px', textAlign: 'center' }} /></td>
                    <td>
                      <select value={t.afterType} onChange={(e) => setSmedTasks((p) => p.map((x, i) => (i === idx ? { ...x, afterType: e.target.value } : x)))} className="pill-select">
                        <option value="INTERNAL">INTERNAL</option>
                        <option value="EXTERNAL">EXTERNAL</option>
                      </select>
                    </td>
                    <td><button type="button" className="row-del-btn" onClick={() => smedTasks.length > 1 && setSmedTasks((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </OR2SolverPageShell>
  );
};

export default LeanQualitySolverPage;
