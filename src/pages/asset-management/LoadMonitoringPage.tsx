import { useState, useEffect, useMemo, useCallback } from "react";
import { Layout } from "@/components/layout/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, Eye, Pencil, Trash2, FileText, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { LoadMonitoringData } from "@/lib/asset-types";
import { useData } from "@/contexts/DataContext";
import { apiRequest } from "@/lib/api";
import { cache } from "@/utils/cache";
import { useNavigate } from "react-router-dom";
import { useAzureADAuth } from "@/contexts/AzureADAuthContext";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/utils/calculations";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AccessControlWrapper } from "@/components/access-control/AccessControlWrapper";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";

export default function LoadMonitoringPage() {
  const { user } = useAzureADAuth();
  const { regions, districts, loadMonitoringRecords, deleteLoadMonitoringRecord } = useData();
  const navigate = useNavigate();
  
  const formatTimeWithAMPM = (time: string) => {
    if (!time) return '-';
    try {
      const [hours, minutes] = time.split(':');
      const hour = parseInt(hours, 10);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const formattedHour = hour % 12 || 12;
      return `${formattedHour}:${minutes} ${ampm}`;
    } catch (error) {
      console.error('Error formatting time:', error);
      return time;
    }
  };

  const [formattedPercentageLoads, setFormattedPercentageLoads] = useState<Record<string, string>>({});
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<Date | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLoadStatus, setSelectedLoadStatus] = useState<string | null>(null);
  
  // Server-side pagination state - no client-side filtering needed
  const [totalRecords, setTotalRecords] = useState(0);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [currentPageData, setCurrentPageData] = useState<LoadMonitoringData[]>([]);
  const [isDataFromCache, setIsDataFromCache] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'retrying' | 'error'>('connected');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20; // Fixed page size like overheadline
  const totalPages = Math.ceil(totalRecords / pageSize);

  // Function to determine load status based on percentage load
  const getLoadStatus = (percentageLoad: number) => {
    if (percentageLoad >= 70) {
      return { status: "OVERLOAD", color: "bg-red-500" };
    } else if (percentageLoad >= 45) {
      return { status: "AVERAGE", color: "bg-yellow-500" };
    } else {
      return { status: "OKAY", color: "bg-green-500" };
    }
  };

  // Filter districts based on selected region
  const filteredDistricts = useMemo(() => {
    if (!selectedRegion) return districts;
    return districts.filter(d => d.regionId === selectedRegion);
  }, [districts, selectedRegion]);

  // Server-side pagination - no client-side filtering needed
  const paginatedRecords = currentPageData;

  // Generate cache key for current page and filters
  const getCacheKey = (page: number) => {
    const filterParams = {
      page,
      date: selectedDate?.toISOString().split('T')[0] || null,
      month: selectedMonth?.toISOString().split('T')[0].substring(0, 7) || null,
      region: selectedRegion,
      district: selectedDistrict,
      searchTerm,
      loadStatus: selectedLoadStatus,
      userRole: user?.role,
      userDistrict: user?.district,
      userRegion: user?.region
    };
    return `loadMonitoring_page_${JSON.stringify(filterParams)}`;
  };

  // Load data for specific page from server with caching and retry logic
  const loadPageData = useCallback(async (page: number, retryCount = 0) => {
    console.log('[LoadMonitoringPage] loadPageData called with page:', page, 'retryCount:', retryCount);
    setIsLoadingPage(true);
    const cacheKey = getCacheKey(page);
    let cached: any = null;
    
    try {
      console.log('[LoadMonitoringPage] Starting loadPageData execution...');
      // Check cache first
      cached = await cache.get(cacheKey) as any;
      if (cached && cached.data && cached.timestamp) {
        const cacheAge = Date.now() - cached.timestamp;
        const maxAge = 5 * 60 * 1000; // 5 minutes
        
        if (cacheAge < maxAge) {
          console.log(`[LoadMonitoringPage] Using cached data for page ${page}, age: ${cacheAge}ms`);
          setCurrentPageData(cached.data.records || cached.data);
          setTotalRecords(cached.data.total || cached.data.length);
          setIsLoadingPage(false);
          setIsDataFromCache(true);
          return;
        }
      }

      const params = new URLSearchParams();
    
      // Apply role-based filtering
      if (user && user.role !== "system_admin" && user.role !== "global_engineer") {
        if (user.role === "district_engineer" || user.role === "technician" || user.role === "district_manager") {
          params.append('district', user.district || '');
        } else if (user.role === "regional_engineer" || user.role === "regional_general_manager") {
          params.append('region', user.region || '');
        }
      }
      
      // Apply filters
      if (selectedDate) {
          params.append('date', selectedDate.toISOString().split('T')[0]);
      }
      if (selectedMonth) {
          params.append('month', selectedMonth.toISOString().split('T')[0].substring(0, 7));
        }
        if (selectedRegion) {
          const regionName = regions.find(r => r.id === selectedRegion)?.name;
          if (regionName) params.append('region', regionName);
        }
        if (selectedDistrict) {
          const districtName = districts.find(d => d.id === selectedDistrict)?.name;
          if (districtName) params.append('district', districtName);
        }
        if (searchTerm.trim() !== "") {
          params.append('search', searchTerm.trim());
        }
        if (selectedLoadStatus && selectedLoadStatus !== "all") {
          params.append('loadStatus', selectedLoadStatus);
        }
        
        // Server-side pagination parameters
        const offset = (page - 1) * pageSize;
        params.append('limit', pageSize.toString());
        params.append('offset', offset.toString());
        params.append('sort', 'createdAt');
        params.append('order', 'desc');
        params.append('countOnly', 'false');
        
        const url = `/api/monitoring?${params.toString()}`;
        console.log('[LoadMonitoringPage] Loading page', page, 'with URL:', url);
        
        console.log('[LoadMonitoringPage] About to make API request...');
        const response = await apiRequest(url);
        console.log('[LoadMonitoringPage] API Response received:', response);
        console.log('[LoadMonitoringPage] Response type:', typeof response);
        console.log('[LoadMonitoringPage] Response keys:', response ? Object.keys(response) : 'null/undefined');
        
        // Update current page data with improved response structure
        const pageData = response?.data || response || [];
        const total = response?.total || (Array.isArray(response) ? response.length : 0);
        
        console.log('[LoadMonitoringPage] Processed pageData:', pageData);
        console.log('[LoadMonitoringPage] Processed total:', total);
        
        console.log('[LoadMonitoringPage] Setting state with:', {
          pageDataLength: pageData.length,
          total,
          pageDataSample: pageData.slice(0, 2)
        });
        
        // Test state setters
        console.log('[LoadMonitoringPage] Before setCurrentPageData');
        setCurrentPageData(pageData);
        console.log('[LoadMonitoringPage] After setCurrentPageData');
        
        console.log('[LoadMonitoringPage] Before setTotalRecords');
        setTotalRecords(total);
        console.log('[LoadMonitoringPage] After setTotalRecords');
        
        setIsDataFromCache(false);
        setConnectionStatus('connected');
        
        console.log('[LoadMonitoringPage] State set successfully');
        
        // Cache the page data
        const cacheData = {
          records: pageData,
          total: total,
          timestamp: Date.now()
        };
        
        await cache.set(cacheKey, cacheData, { maxAge: 5 * 60 * 1000 }); // 5 minutes cache
        console.log(`[LoadMonitoringPage] Cached page ${page} data`);
        
        console.log('[LoadMonitoringPage] Loaded page', page, 'with', pageData.length, 'records. Total:', total);
        console.log('[LoadMonitoringPage] Pagination info:', {
          page: response.page,
          pageSize: response.pageSize,
          totalPages: response.totalPages,
          hasNextPage: response.hasNextPage,
          hasPreviousPage: response.hasPreviousPage
        });
      } catch (error) {
        console.error('Error loading page data:', error);
        
        // Retry logic for intermittent 500 errors
        if (retryCount < 3 && (error.message?.includes('500') || error.message?.includes('Internal Server Error'))) {
          const retryDelay = Math.pow(2, retryCount) * 1000; // Exponential backoff: 1s, 2s, 4s
          console.log(`[LoadMonitoringPage] Retrying page ${page} in ${retryDelay}ms (attempt ${retryCount + 1}/3)`);
          
          setConnectionStatus('retrying');
          setTimeout(() => {
            loadPageData(page, retryCount + 1);
          }, retryDelay);
          return;
        }
        
        // If we have cached data, show it as fallback
        if (cached && cached.data) {
          console.log('[LoadMonitoringPage] Using cached data as fallback due to server error');
          setCurrentPageData(cached.data.records || cached.data);
          setTotalRecords(cached.data.total || cached.data.length);
          setIsDataFromCache(true);
          setConnectionStatus('error');
          toast.error('Server temporarily unavailable. Showing cached data.');
        } else {
          setConnectionStatus('error');
          toast.error('Failed to load page data. Please try again.');
        }
      } finally {
        setIsLoadingPage(false);
      }
    }, [user, selectedDate, selectedMonth, selectedRegion, selectedDistrict, searchTerm, selectedLoadStatus, regions, districts]);

    // Clear cache when filters change
    const clearPageCache = async () => {
      try {
        // Clear all load monitoring page caches
        const cacheInfo = await cache.getInfo();
        const pageCacheKeys = cacheInfo
          .filter(info => info.key.startsWith('loadMonitoring_page_'))
          .map(info => info.key);
        
        for (const key of pageCacheKeys) {
          await cache.delete(key);
        }
        console.log('[LoadMonitoringPage] Cleared page cache, removed', pageCacheKeys.length, 'entries');
      } catch (error) {
        console.error('[LoadMonitoringPage] Error clearing cache:', error);
      }
    };

  // Format percentage loads when records change
  useEffect(() => {
    const formatted: Record<string, string> = {};
    currentPageData.forEach(record => {
      formatted[record.id] = typeof record.percentageLoad === 'number' ? record.percentageLoad.toFixed(2) : "0.00";
    });
    setFormattedPercentageLoads(formatted);
  }, [currentPageData]);

  // Load initial data and when page/filters change
  useEffect(() => {
    console.log('[LoadMonitoringPage] useEffect triggered with:', {
      user: !!user,
      currentPage,
      selectedDate,
      selectedMonth,
      selectedRegion,
      selectedDistrict,
      searchTerm,
      selectedLoadStatus
    });
    if (user) {
      console.log('[LoadMonitoringPage] Calling loadPageData...');
      loadPageData(currentPage);
    }
  }, [user, currentPage, selectedDate, selectedMonth, selectedRegion, selectedDistrict, searchTerm, selectedLoadStatus, loadPageData]);

  // Monitor state changes
  useEffect(() => {
    console.log('[LoadMonitoringPage] State changed:', {
      currentPageDataLength: currentPageData.length,
      totalRecords,
      isLoadingPage
    });
  }, [currentPageData, totalRecords, isLoadingPage]);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
    clearPageCache(); // Clear cache when filters change
  }, [selectedDate, selectedMonth, selectedRegion, selectedDistrict, searchTerm, selectedLoadStatus, clearPageCache]);

  const handleView = (id: string) => {
    navigate(`/asset-management/load-monitoring/details/${id}`);
  };

  const handleEdit = (id: string) => {
    navigate(`/asset-management/load-monitoring/edit/${id}`);
  };

  const handleDelete = async (id: string) => {
    const record = currentPageData.find(r => r.id === id);
    if (!record) return;

    // Check if user has permission to delete
    if (user?.role === 'global_engineer' || user?.role === 'system_admin') {
      await deleteLoadMonitoringRecord(id);
      toast.success("Load monitoring record deleted successfully");
      
      // Clear page cache after deleting record
      await clearPageCache();
      
      // Reload current page to show updated data
      await loadPageData(currentPage);
      return;
    }

    if (user?.role === 'regional_engineer' && record.region === user.region) {
        await deleteLoadMonitoringRecord(id);
        toast.success("Load monitoring record deleted successfully");
        
        // Clear page cache after deleting record
        await clearPageCache();
        
        // Reload current page to show updated data
        await loadPageData(currentPage);
        return;
    }

    if ((user?.role === 'district_engineer' || user?.role === 'technician') && record.district === user.district) {
        await deleteLoadMonitoringRecord(id);
        toast.success("Load monitoring record deleted successfully");
        
        // Clear page cache after deleting record
        await clearPageCache();
        
        // Reload current page to show updated data
        await loadPageData(currentPage);
        return;
    }

    toast.error("You don't have permission to delete this record");
  };

  const handleExportToPDF = async (record: LoadMonitoringData) => {
    try {
      // Create a new PDF document
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]); // A4 size
      
      // Load fonts
      const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      
      // Define layout constants
      const { width, height } = page.getSize();
      const margin = 50;
      const lineHeight = 20;
      const sectionSpacing = 30;
      
      let currentY = height - margin;
      
      // Add header
      page.drawText('LOAD MONITORING REPORT', {
        x: margin,
        y: currentY,
        size: 24,
        color: rgb(0, 0.2, 0.4),
        font: boldFont,
      });
      currentY -= lineHeight * 2;

      // Add report metadata
      page.drawText(`Report Date: ${formatDate(record.date)}`, {
        x: margin,
        y: currentY,
        size: 12,
        color: rgb(0.2, 0.2, 0.2),
        font: regularFont,
      });
      currentY -= lineHeight;

      // Add basic information
      const basicInfoY = currentY;
      await page.drawText("Basic Information:", { x: 50, y: currentY, size: 12, font: boldFont });
      currentY -= 20;
      await page.drawText(`Date: ${formatDate(record.date)}`, { x: 50, y: currentY, size: 10 });
      await page.drawText(`Time: ${record.time}`, { x: 300, y: currentY, size: 10 });
      currentY -= 15;
      await page.drawText(`Substation: ${record.substationName}`, { x: 50, y: currentY, size: 10 });
      await page.drawText(`Number: ${record.substationNumber}`, { x: 300, y: currentY, size: 10 });
      currentY -= 15;
      await page.drawText(`Region: ${record.region}`, { x: 50, y: currentY, size: 10 });
      await page.drawText(`District: ${record.district}`, { x: 300, y: currentY, size: 10 });
      currentY -= 15;
      await page.drawText(`Location: ${record.location}`, { x: 50, y: currentY, size: 10 });
      await page.drawText(`Rating: ${record.rating} KVA`, { x: 300, y: currentY, size: 10 });
      currentY -= 15;
      await page.drawText(`Peak Load Status: ${record.peakLoadStatus}`, { x: 50, y: currentY, size: 10 });
      await page.drawText(`Created By: ${record.createdBy?.name || 'Unknown'}`, { x: 300, y: currentY, size: 10 });
      currentY -= 15;
      await page.drawText(`GPS Location: ${record.gpsLocation || 'N/A'}`, { x: 50, y: currentY, size: 10 });
      currentY -= 25;

      // Add feeder legs information
      currentY -= sectionSpacing;
      page.drawText('Feeder Legs Information:', {
        x: margin,
        y: currentY,
        size: 14,
        color: rgb(0, 0.2, 0.4),
        font: boldFont,
      });
      currentY -= lineHeight;

      record.feederLegs.forEach((leg, index) => {
        if (currentY < margin + lineHeight * 5) {
          const newPage = pdfDoc.addPage([595.28, 841.89]);
          currentY = height - margin;
        }

        page.drawText(`Feeder Leg ${index + 1}:`, {
          x: margin,
          y: currentY,
          size: 12,
          color: rgb(0.2, 0.2, 0.2),
          font: boldFont,
        });
        currentY -= lineHeight;

        const legInfo = [
          ['Red Phase Current', `${typeof leg.redPhaseCurrent === 'number' ? leg.redPhaseCurrent.toFixed(2) : '0.00'} A`],
          ['Yellow Phase Current', `${typeof leg.yellowPhaseCurrent === 'number' ? leg.yellowPhaseCurrent.toFixed(2) : '0.00'} A`],
          ['Blue Phase Current', `${typeof leg.bluePhaseCurrent === 'number' ? leg.bluePhaseCurrent.toFixed(2) : '0.00'} A`],
          ['Neutral Current', `${typeof leg.neutralCurrent === 'number' ? leg.neutralCurrent.toFixed(2) : '0.00'} A`]
        ];

        legInfo.forEach(([label, value]) => {
          page.drawText(`${label}: ${value}`, {
            x: margin + 20,
            y: currentY,
            size: 12,
            color: rgb(0.2, 0.2, 0.2),
            font: regularFont,
          });
          currentY -= lineHeight;
        });

        currentY -= lineHeight;
      });

      // Add calculated load information
      currentY -= sectionSpacing;
      page.drawText('Calculated Load Information:', {
        x: margin,
        y: currentY,
        size: 14,
        color: rgb(0, 0.2, 0.4),
        font: boldFont,
      });
      currentY -= lineHeight;

      const loadInfo = [
        ['Rated Load', `${typeof record.ratedLoad === 'number' ? record.ratedLoad.toFixed(2) : '0.00'} A`],
        ['Red Phase Bulk Load', `${typeof record.redPhaseBulkLoad === 'number' ? record.redPhaseBulkLoad.toFixed(2) : '0.00'} A`],
        ['Yellow Phase Bulk Load', `${typeof record.yellowPhaseBulkLoad === 'number' ? record.yellowPhaseBulkLoad.toFixed(2) : '0.00'} A`],
        ['Blue Phase Bulk Load', `${typeof record.bluePhaseBulkLoad === 'number' ? record.bluePhaseBulkLoad.toFixed(2) : '0.00'} A`],
        ['Average Current', `${typeof record.averageCurrent === 'number' ? record.averageCurrent.toFixed(2) : '0.00'} A`],
        ['Percentage Load', `${typeof record.percentageLoad === 'number' ? record.percentageLoad.toFixed(2) : '0.00'}%`],
        ['Maximum Full Load', `${typeof record.percentageLoad === 'number' ? record.percentageLoad.toFixed(2) : '0.00'}%`],
        ['10% Rated Neutral', `${typeof record.tenPercentFullLoadNeutral === 'number' ? record.tenPercentFullLoadNeutral.toFixed(2) : '0.00'} A`],
        ['Calculated Neutral', `${typeof record.calculatedNeutral === 'number' ? record.calculatedNeutral.toFixed(2) : '0.00'} A`]
      ];

      loadInfo.forEach(([label, value]) => {
        page.drawText(`${label}: ${value}`, {
          x: margin,
          y: currentY,
          size: 12,
          color: rgb(0.2, 0.2, 0.2),
          font: regularFont,
        });
        currentY -= lineHeight;
      });

      // Add load status
      currentY -= lineHeight;
      const loadStatus = getLoadStatus(typeof record.percentageLoad === 'number' ? record.percentageLoad : 0);
      page.drawText(`Economical Load Status: ${loadStatus.status}`, {
        x: margin,
        y: currentY,
        size: 14,
        color: loadStatus.status === "OVERLOAD" ? rgb(0.8, 0.2, 0.2) : 
               loadStatus.status === "AVERAGE" ? rgb(0.8, 0.6, 0.2) : 
               rgb(0.2, 0.6, 0.2),
        font: boldFont,
      });

      // Add Maximum Full Load status
      currentY -= lineHeight;
      const maxFullLoadStatus = typeof record.percentageLoad === 'number' && record.percentageLoad >= 100 ? "OVERLOAD" : "OKAY";
      page.drawText(`Maximum Full Load Status: ${maxFullLoadStatus}`, {
        x: margin,
        y: currentY,
        size: 14,
        color: maxFullLoadStatus === "OVERLOAD" ? rgb(0.8, 0.2, 0.2) : rgb(0.2, 0.6, 0.2),
        font: boldFont,
      });

      // Add footer with page numbers
      const pages = pdfDoc.getPages();
      pages.forEach((page, index) => {
        page.drawText(`Page ${index + 1} of ${pages.length}`, {
          x: width - margin - 50,
          y: margin - 20,
          size: 10,
          color: rgb(0.5, 0.5, 0.5),
          font: regularFont,
        });
      });

      // Save the PDF
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `load-monitoring-${record.substationNumber}-${formatDate(record.date)}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("PDF report generated successfully");
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Failed to generate PDF report");
    }
  };

  const handleExportToCSV = (record: LoadMonitoringData) => {
    // Create CSV content
    const csvContent = [
      ["Load Monitoring Report"],
      ["Date", formatDate(record.date)],
      ["Time", record.time],
      ["Substation Name", record.substationName],
      ["Substation Number", record.substationNumber],
      ["Region", record.region],
      ["District", record.district],
      ["Location", record.location],
      ["Rating (KVA)", record.rating],
      ["Peak Load Status", record.peakLoadStatus],
      [],
      ["Feeder Legs Information"],
      ["Leg", "Red Phase (A)", "Yellow Phase (A)", "Blue Phase (A)", "Neutral (A)"]
    ];

    // Add feeder legs data
    record.feederLegs.forEach((leg, index) => {
      csvContent.push([
        `Leg ${index + 1}`,
        typeof leg.redPhaseCurrent === 'number' ? leg.redPhaseCurrent.toFixed(2) : '0.00',
        typeof leg.yellowPhaseCurrent === 'number' ? leg.yellowPhaseCurrent.toFixed(2) : '0.00',
        typeof leg.bluePhaseCurrent === 'number' ? leg.bluePhaseCurrent.toFixed(2) : '0.00',
        typeof leg.neutralCurrent === 'number' ? leg.neutralCurrent.toFixed(2) : '0.00'
      ]);
    });

    csvContent.push(
      [],
      ["Calculated Load Information"],
      ["Metric", "Value"],
      ["Rated Load (A)", typeof record.ratedLoad === 'number' ? record.ratedLoad.toFixed(2) : '0.00'],
      ["Red Phase Bulk Load (A)", typeof record.redPhaseBulkLoad === 'number' ? record.redPhaseBulkLoad.toFixed(2) : '0.00'],
      ["Yellow Phase Bulk Load (A)", typeof record.yellowPhaseBulkLoad === 'number' ? record.yellowPhaseBulkLoad.toFixed(2) : '0.00'],
      ["Blue Phase Bulk Load (A)", typeof record.bluePhaseBulkLoad === 'number' ? record.bluePhaseBulkLoad.toFixed(2) : '0.00'],
      ["Average Current (A)", typeof record.averageCurrent === 'number' ? record.averageCurrent.toFixed(2) : '0.00'],
      ["Percentage Load (%)", typeof record.percentageLoad === 'number' ? record.percentageLoad.toFixed(2) : '0.00'],
      ["10% Rated Neutral (A)", typeof record.tenPercentFullLoadNeutral === 'number' ? record.tenPercentFullLoadNeutral.toFixed(2) : '0.00'],
      ["Calculated Neutral (A)", typeof record.calculatedNeutral === 'number' ? record.calculatedNeutral.toFixed(2) : '0.00']
    );

    // Add load status
    const loadStatus = getLoadStatus(typeof record.percentageLoad === 'number' ? record.percentageLoad : 0);
    csvContent.push(
      [],
      ["Load Status", loadStatus.status]
    );

    // Convert to CSV string
    const csvString = csvContent.map(row => row.join(",")).join("\n");
    
    // Create and download file
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `load-monitoring-${record.substationNumber}-${formatDate(record.date)}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast.success("CSV report generated successfully");
  };

  const handleExportAllToCSV = () => {
    // Define headers
    const headers = [
      "Date",
      "Time",
      "Substation Name",
      "Substation Number",
      "Region",
      "District",
      "Location",
      "Rating (KVA)",
      "Peak Load Status",
      "Created By",
      "Rated Load (A)",
      "Red Phase Bulk Load (A)",
      "Yellow Phase Bulk Load (A)",
      "Blue Phase Bulk Load (A)",
      "Average Current (A)",
      "Percentage Load (%)",
      "10% Rated Neutral (A)",
      "Calculated Neutral (A)",
      "Load Status"
    ];

    // Add each record as a single row
    const rows = currentPageData.map(record => {
      const loadStatus = getLoadStatus(typeof record.percentageLoad === 'number' ? record.percentageLoad : 0);
      return [
        formatDate(record.date),
        formatTimeWithAMPM(record.time),
        record.substationName || '',
        record.substationNumber || '',
        record.region || '',
        record.district || '',
        record.location || '',
        record.rating || '',
        record.peakLoadStatus || '',
        record.createdBy?.name || 'Unknown',
        typeof record.ratedLoad === 'number' ? record.ratedLoad.toFixed(2) : '',
        typeof record.redPhaseBulkLoad === 'number' ? record.redPhaseBulkLoad.toFixed(2) : '',
        typeof record.yellowPhaseBulkLoad === 'number' ? record.yellowPhaseBulkLoad.toFixed(2) : '',
        typeof record.bluePhaseBulkLoad === 'number' ? record.bluePhaseBulkLoad.toFixed(2) : '',
        typeof record.averageCurrent === 'number' ? record.averageCurrent.toFixed(2) : '',
        typeof record.percentageLoad === 'number' ? record.percentageLoad.toFixed(2) : '',
        typeof record.tenPercentFullLoadNeutral === 'number' ? record.tenPercentFullLoadNeutral.toFixed(2) : '',
        typeof record.calculatedNeutral === 'number' ? record.calculatedNeutral.toFixed(2) : '',
        loadStatus.status
      ].map(value => {
        // Handle values that might contain commas or quotes
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      });
    });

    // Combine headers and rows
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    // Create and download file
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `load-monitoring-records-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("All records exported to CSV successfully");
  };

  // Filter change handlers
  const handleRegionChange = (region: string) => {
    setSelectedRegion(region);
    setCurrentPage(1);
  };

  const handleDistrictChange = (district: string) => {
    setSelectedDistrict(district);
    setCurrentPage(1);
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSelectedDate(null);
    setSelectedMonth(null);
    setSelectedRegion(null);
    setSelectedDistrict(null);
    setSearchTerm("");
    setSelectedLoadStatus("all");
    setCurrentPage(1); // Reset to first page
    clearPageCache(); // Clear cache when filters are reset
  };



  return (
    <AccessControlWrapper type="asset">
      <Layout>
        <div className="container mx-auto p-4">
          {/* Header Section */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold">Load Monitoring</h1>
              {isDataFromCache && (
                <p className="text-sm text-blue-600 mt-1">
                  📋 Showing cached data
                </p>
              )}
              {connectionStatus === 'retrying' && (
                <p className="text-sm text-yellow-600 mt-1">
                  🔄 Retrying connection... Please wait
                </p>
              )}
              {connectionStatus === 'error' && (
                <p className="text-sm text-red-600 mt-1">
                  ⚠️ Connection issues detected. Some data may be from cache.
                </p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <Button onClick={handleExportAllToCSV} variant="outline" className="w-full sm:w-auto">
                <Download className="mr-2 h-4 w-4" />
                Export All to CSV
              </Button>
              <Button onClick={() => navigate('/asset-management/create-load-monitoring')} className="w-full sm:w-auto">
                Add New Record
              </Button>
              <Button 
                variant="outline" 
                onClick={async () => {
                  await clearPageCache();
                  setConnectionStatus('connected');
                  await loadPageData(currentPage);
                  toast.success("Data refreshed");
                }}
                disabled={isLoadingPage}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${isLoadingPage ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              {connectionStatus === 'error' && (
                <Button 
                  variant="outline" 
                  onClick={async () => {
                    setConnectionStatus('connected');
                    await loadPageData(currentPage);
                  }}
                  disabled={isLoadingPage}
                  className="border-red-500 text-red-600 hover:bg-red-50"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Retry Connection
                </Button>
              )}
            </div>
          </div>

          {/* Filters Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="space-y-2">
              <Label>Date</Label>
              <DatePicker
                value={selectedDate}
                onChange={setSelectedDate}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Month</Label>
              <DatePicker
                value={selectedMonth}
                onChange={setSelectedMonth}
                picker="month"
              />
            </div>
            
            {/* Region Filter Dropdown */}
            {(user?.role === 'global_engineer' || user?.role === 'system_admin' || user?.role === 'regional_engineer' || user?.role === 'project_engineer') && (
              <div className="space-y-2">
                <Label>Region</Label>
                <div className="w-full">
                  <Select
                    value={selectedRegion}
                    onValueChange={handleRegionChange}
                    disabled={user?.role === 'regional_engineer' || user?.role === 'project_engineer'}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select region" />
                    </SelectTrigger>
                    <SelectContent>
                      {(user?.role === 'regional_engineer' || user?.role === 'project_engineer')
                        ? regions.filter(r => r.name === user.region).map(region => (
                            <SelectItem key={region.id} value={region.id}>
                              {region.name}
                            </SelectItem>
                          ))
                        : regions.map(region => (
                            <SelectItem key={region.id} value={region.id}>
                              {region.name}
                            </SelectItem>
                          ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            
            {(user?.role === 'global_engineer' || 
              user?.role === 'system_admin' || 
              user?.role === 'regional_engineer') && (
              <div className="space-y-2">
                <Label>District</Label>
                <div className="w-full">
                  <Select
                    value={selectedDistrict}
                    onValueChange={handleDistrictChange}
                    disabled={!selectedRegion && user?.role !== 'regional_engineer'}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select district" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredDistricts.map(district => (
                        <SelectItem key={district.id} value={district.id}>
                          {district.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>

          {/* Search Bar */}
          <div className="mb-4 flex justify-end">
            <input
              type="text"
              placeholder="Search by substation, number, region, district, or location..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="border rounded px-3 py-2 w-full max-w-xs focus:outline-none focus:ring focus:border-blue-300"
            />
          </div>

          {/* Reset Filters Button */}
          <div className="flex justify-end mb-4 gap-2">
            <Select
              value={selectedLoadStatus || "all"}
              onValueChange={setSelectedLoadStatus}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Economical Load Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="OVERLOAD">Overload</SelectItem>
                <SelectItem value="Action Required">Action Required</SelectItem>
                <SelectItem value="OKAY">Okay</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              onClick={handleResetFilters}
              disabled={!selectedDate && !selectedMonth && !selectedRegion && !selectedDistrict && !searchTerm && selectedLoadStatus === "all"}
              className="w-full sm:w-auto"
            >
              Reset Filters
            </Button>
          </div>

          {/* Table Section */}
          <Card>
            <CardContent className="p-0 sm:p-6">
              <div className="overflow-x-auto relative">
                <Table>
                  <TableCaption>List of load monitoring records</TableCaption>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="whitespace-nowrap">Date</TableHead>
                      <TableHead className="whitespace-nowrap">Time</TableHead>
                      <TableHead className="whitespace-nowrap">Substation</TableHead>
                      <TableHead className="whitespace-nowrap">Region</TableHead>
                      <TableHead className="whitespace-nowrap">District</TableHead>
                      <TableHead className="whitespace-nowrap">Rating (KVA)</TableHead>
                      <TableHead className="whitespace-nowrap">Maximum Full Load</TableHead>
                      <TableHead className="whitespace-nowrap">Full Load Status</TableHead>
                      <TableHead className="whitespace-nowrap">Peak Status</TableHead>
                      <TableHead className="whitespace-nowrap">Created By</TableHead>
                      <TableHead className="whitespace-nowrap sticky right-0 bg-background">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedRecords.map((record) => {
                      // Use direct values for consistency with view details
                      const region = record.region || regions.find(r => r.id === record.regionId)?.name || 'Unknown';
                      const district = record.district || districts.find(d => d.id === record.districtId)?.name || 'Unknown';
                      const loadStatus = getLoadStatus(typeof record.percentageLoad === 'number' ? record.percentageLoad : 0);
                      
                      return (
                        <TableRow 
                          key={record.id}
                          className="hover:bg-muted/50"
                        >
                          <TableCell className="whitespace-nowrap">{format(new Date(record.date), 'MMM d, yyyy')}</TableCell>
                          <TableCell className="whitespace-nowrap">{formatTimeWithAMPM(record.time)}</TableCell>
                          <TableCell className="whitespace-nowrap">{
                            record.substationName && record.substationNumber
                              ? `${record.substationName} (${record.substationNumber})`
                              : record.substationName || record.substationNumber || "-"
                          }</TableCell>
                          <TableCell className="whitespace-nowrap">{region}</TableCell>
                          <TableCell className="whitespace-nowrap">{district}</TableCell>
                          <TableCell className="whitespace-nowrap">{record.rating}</TableCell>
                          <TableCell>
                            <Badge className={Number(formattedPercentageLoads[record.id]) >= 100 ? 'bg-red-500' : 
                                             Number(formattedPercentageLoads[record.id]) >= 70 ? 'bg-yellow-500' : 
                                             'bg-green-500'}>
                              {formattedPercentageLoads[record.id] ?? "0.00"}%
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge className={Number(formattedPercentageLoads[record.id]) >= 100 ? 'bg-red-500' : 
                                             Number(formattedPercentageLoads[record.id]) >= 70 ? 'bg-yellow-500' : 
                                             'bg-green-500'}>
                              {Number(formattedPercentageLoads[record.id]) >= 100 ? 'OVERLOAD' : 
                               Number(formattedPercentageLoads[record.id]) >= 70 ? 'Action Required' : 
                               'OKAY'}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{record.peakLoadStatus}</TableCell>
                          <TableCell className="whitespace-nowrap">{record.createdBy?.name || 'Unknown'}</TableCell>
                          <TableCell className="sticky right-0 bg-background">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <span className="sr-only">Open menu</span>
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-[200px]">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuItem onClick={() => handleView(record.id)}>
                                  View Details
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleExportToPDF(record)}>
                                  <FileText className="mr-2 h-4 w-4" />
                                  Export to PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleExportToCSV(record)}>
                                  <Download className="mr-2 h-4 w-4" />
                                  Export to CSV
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleEdit(record.id)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  onClick={() => handleDelete(record.id)}
                                  className="text-red-600 focus:text-red-600"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t">
                    <div className="flex-1 text-sm text-muted-foreground">
                      {isLoadingPage ? (
                        "Loading..."
                      ) : (
                        <>
                          Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalRecords)} of {totalRecords} results
                          {isDataFromCache && (
                            <span className="ml-2 text-blue-600">📋 Cached</span>
                          )}
                          {connectionStatus === 'retrying' && (
                            <span className="ml-2 text-yellow-600">🔄 Retrying</span>
                          )}
                          {connectionStatus === 'error' && (
                            <span className="ml-2 text-red-600">⚠️ Connection Error</span>
                          )}
                        </>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={currentPage === 1 || isLoadingPage}
                      >
                        Previous
                      </Button>
                      <span className="text-sm text-muted-foreground">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages || isLoadingPage}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    </AccessControlWrapper>
  );
}
