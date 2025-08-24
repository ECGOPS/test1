import { useState, useEffect } from "react";
import { useAzureADAuth } from "@/contexts/AzureADAuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format, isValid, parseISO } from "date-fns";
import LoggingService, { LogEntry } from "@/services/LoggingService";

// Extended interface to match actual backend response
interface UserLog extends LogEntry {
  // No additional properties needed - LogEntry already has everything we need
}

import { Loader2, ArrowLeft, Download, Filter, RefreshCw, ChevronLeft, ChevronRight, Trash2, X, Activity, Users, Shield, Database, Eye, Calendar, MapPin, User, FileText, Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/components/ui/sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PermissionService } from "@/services/PermissionService";

export default function UserLogsPage() {
  const { user } = useAzureADAuth();
  const [logs, setLogs] = useState<UserLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedAction, setSelectedAction] = useState<string>("all");
  const [selectedEntityType, setSelectedEntityType] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalLogs, setTotalLogs] = useState(0);
  const [isPageChanging, setIsPageChanging] = useState(false);
  const [selectedLog, setSelectedLog] = useState<UserLog | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const navigate = useNavigate();
  const permissionService = PermissionService.getInstance();
  const loggingService = LoggingService.getInstance();

  const actions = ["Create", "Update", "Delete", "View"];
  const entityTypes = [
    "Outage", 
    "User", 
    "Broadcast", 
    "Feeder", 
    "VITAsset", 
    "VITInspection", 
    "SubstationInspection", 
    "OverheadLineInspection",
    "LoadMonitoring",
    "DistrictPopulation"
  ];

  // Check permissions
  const canViewLogs = user?.role ? permissionService.canAccessFeature(user.role, 'user_logs') : false;
  const canDeleteLogs = user?.role ? permissionService.canDeleteFeature(user.role, 'user_logs') : false;
  const canDeleteAllLogs = user?.role ? permissionService.canAccessFeature(user.role, 'user_logs_delete_all') : false;

  useEffect(() => {
    if (!canViewLogs) {
      toast.error("You don't have permission to view user logs");
      navigate("/dashboard");
      return;
    }
    fetchLogs();
  }, [startDate, endDate, selectedAction, selectedEntityType, currentPage, itemsPerPage]);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [startDate, endDate, selectedAction, selectedEntityType]);

  const fetchLogs = async () => {
    if (isPageChanging) {
      setIsPageChanging(true);
    } else {
    setIsLoading(true);
    }
    
    try {
      const filters = {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        action: selectedAction === "all" ? undefined : selectedAction,
        resourceType: selectedEntityType === "all" ? undefined : selectedEntityType
      };
      
      const pagination = {
        limit: itemsPerPage,
        offset: (currentPage - 1) * itemsPerPage
      };
      
      // Fetch logs with pagination
      const logs = await loggingService.getLogs(filters, pagination);
      setLogs(logs as UserLog[]);
      
      // Fetch total count for pagination
      const total = await loggingService.getLogsCount(filters);
      setTotalLogs(total);
    } catch (error) {
      console.error("Error fetching logs:", error);
      toast.error("Failed to fetch logs");
    } finally {
      setIsLoading(false);
      setIsPageChanging(false);
    }
  };

  const handlePageChange = (page: number) => {
    setIsPageChanging(true);
    setCurrentPage(page);
  };

  const handleItemsPerPageChange = (value: string) => {
    setItemsPerPage(parseInt(value));
    setCurrentPage(1); // Reset to first page when changing items per page
  };

  const handleLogClick = (log: UserLog) => {
    setSelectedLog(log);
    setIsDialogOpen(true);
  };

  const exportToCSV = async () => {
    try {
      toast.info("Preparing export...");
      
      // Fetch all logs for export (without pagination)
      const filters = {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        action: selectedAction === "all" ? undefined : selectedAction,
        resourceType: selectedEntityType === "all" ? undefined : selectedEntityType
      };
      
      // Get all logs for export (limit to 10000 to prevent memory issues)
      const allLogs = await loggingService.getLogs(filters, { limit: 10000, offset: 0 });
      
      const headers = ["Region", "District/Section", "Timestamp", "User", "Role", "Action", "Resource Type", "Description", "Changes", "Actions"];
    const csvContent = [
      headers.join(","),
        ...allLogs.map(log => [
        log.region || "",
        log.district || "",
        log.timestamp,
        log.userName,
        log.userRole,
        log.action,
          log.resourceType || "",
          log.description || "",
          log.changes ? JSON.stringify(log.changes) : (log.oldValues && log.newValues ? `Before: ${JSON.stringify(log.oldValues)}, After: ${JSON.stringify(log.newValues)}` : ""),
          "View Details Available"
      ].join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `user_logs_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
      toast.success(`Exported ${allLogs.length} logs to CSV`);
    } catch (error) {
      console.error("Error exporting logs:", error);
      toast.error("Failed to export logs");
    }
  };

  const getActionColor = (action: string) => {
    switch (action.toLowerCase()) {
      case "create":
        return "bg-green-100 text-green-800 border-green-200";
      case "update":
      case "edit":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "delete":
        return "bg-red-100 text-red-800 border-red-200";
      case "view":
        return "bg-gray-100 text-gray-800 border-gray-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setSelectedAction("all");
    setSelectedEntityType("all");
    setCurrentPage(1); // Reset to first page when clearing filters
  };

  const deleteAllLogs = async () => {
    try {
      await loggingService.clearLogs();
      toast.success("All logs cleared successfully");
      fetchLogs();
    } catch (error) {
      console.error("Error clearing logs:", error);
      toast.error("Failed to clear logs");
    }
  };

  // Calculate pagination
  const totalPages = Math.ceil(totalLogs / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalLogs);
  const currentLogs = logs; // No need to slice since we're getting paginated data from server

  if (!canViewLogs) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
        <div className="text-center bg-white p-8 rounded-xl shadow-lg border border-slate-200">
          <Shield className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h1>
          <p className="text-gray-600">You don't have permission to view user logs.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="container mx-auto p-6 space-y-8">
        {/* Header Section */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="flex items-center space-x-4">
              <div className="p-3 bg-blue-100 rounded-xl">
                <Activity className="h-8 w-8 text-blue-600" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-slate-900">Audit Logs</h1>
                <p className="text-slate-600 mt-1">Comprehensive tracking of all system activities and changes</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/dashboard")}
                className="flex items-center space-x-2 border-slate-300 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
                <span>Dashboard</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchLogs}
                className="flex items-center space-x-2 border-slate-300 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </Button>
          <Button
            onClick={exportToCSV}
                className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </Button>
          {canDeleteAllLogs && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" className="flex items-center space-x-2">
                  <Trash2 className="h-4 w-4" />
                  <span>Clear All</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear All Logs</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete all user logs.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={deleteAllLogs} className="bg-red-600 hover:bg-red-700">
                    Clear All
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border-0 shadow-sm bg-gradient-to-r from-blue-50 to-blue-100">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-500 rounded-lg">
                  <Database className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-blue-600">Total Logs</p>
                  <p className="text-2xl font-bold text-blue-900">{totalLogs.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-0 shadow-sm bg-gradient-to-r from-green-50 to-green-100">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-500 rounded-lg">
                  <Users className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-green-600">Current Page</p>
                  <p className="text-2xl font-bold text-green-900">{currentPage} of {totalPages || 1}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-0 shadow-sm bg-gradient-to-r from-purple-50 to-purple-100">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-purple-500 rounded-lg">
                  <Filter className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-purple-600">Items Per Page</p>
                  <p className="text-2xl font-bold text-purple-900">{itemsPerPage}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters Section */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center space-x-2 mb-6">
            <div className="p-2 bg-slate-100 rounded-lg">
              <Filter className="h-4 w-4 text-slate-600" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900">Search & Filters</h2>
      </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-3">
              <Label htmlFor="startDate" className="text-sm font-medium text-slate-700">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
              />
            </div>
            <div className="space-y-3">
              <Label htmlFor="endDate" className="text-sm font-medium text-slate-700">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
              />
            </div>
            <div className="space-y-3">
              <Label htmlFor="action" className="text-sm font-medium text-slate-700">Action Type</Label>
              <Select value={selectedAction} onValueChange={setSelectedAction}>
                <SelectTrigger className="border-slate-300 focus:border-blue-500 focus:ring-blue-500">
                  <SelectValue placeholder="All Actions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {actions.map((action) => (
                    <SelectItem key={action} value={action}>
                      {action}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-3">
              <Label htmlFor="entityType" className="text-sm font-medium text-slate-700">Resource Type</Label>
              <Select value={selectedEntityType} onValueChange={setSelectedEntityType}>
                <SelectTrigger className="border-slate-300 focus:border-blue-500 focus:ring-blue-500">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {entityTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="flex justify-end mt-6 pt-4 border-t border-slate-200">
            <Button 
              variant="outline" 
              onClick={clearFilters} 
              className="flex items-center space-x-2 border-slate-300 hover:bg-slate-50 text-slate-700"
            >
              <X className="h-4 w-4" />
              <span>Clear All Filters</span>
            </Button>
          </div>
        </div>

        {/* Logs Table Section */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="border-b border-slate-200 bg-slate-50/50">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center space-x-2 text-slate-900">
                <Activity className="h-5 w-5 text-blue-600" />
                <span>Audit Logs</span>
              </CardTitle>
              <div className="text-sm text-slate-600">
                Showing {startIndex + 1}-{endIndex} of {totalLogs} total logs
              </div>
            </div>
        </CardHeader>
          <CardContent className="p-0">
            {isPageChanging && (
              <div className="flex items-center justify-center py-6 border-b border-slate-200 bg-blue-50/50">
                <Loader2 className="h-5 w-5 animate-spin mr-3 text-blue-600" />
                <span className="text-sm font-medium text-blue-700">Loading page {currentPage}...</span>
              </div>
            )}
            
          <ScrollArea className="h-[600px]">
            <Table>
              <TableHeader>
                  <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                    <TableHead className="font-semibold text-slate-700">Region</TableHead>
                    <TableHead className="font-semibold text-slate-700">District/Section</TableHead>
                    <TableHead className="font-semibold text-slate-700">Timestamp</TableHead>
                    <TableHead className="font-semibold text-slate-700">User</TableHead>
                    <TableHead className="font-semibold text-slate-700">Role</TableHead>
                    <TableHead className="font-semibold text-slate-700">Action</TableHead>
                    <TableHead className="font-semibold text-slate-700">Resource Type</TableHead>
                    <TableHead className="font-semibold text-slate-700">Description</TableHead>
                    <TableHead className="font-semibold text-slate-700">Changes</TableHead>
                    <TableHead className="font-semibold text-slate-700">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                      <TableCell colSpan={10} className="text-center py-12">
                        <div className="flex flex-col items-center space-y-3">
                          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                          <p className="text-slate-600 font-medium">Loading audit logs...</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : currentLogs.length === 0 ? (
                  <TableRow>
                      <TableCell colSpan={10} className="text-center py-12">
                        <div className="flex flex-col items-center space-y-3">
                          <Database className="h-12 w-12 text-slate-400" />
                          <div className="text-center">
                            <p className="text-slate-600 font-medium">No logs found</p>
                            <p className="text-slate-500 text-sm">Try adjusting your filters or check back later</p>
                          </div>
                        </div>
                    </TableCell>
                  </TableRow>
                ) : (
                    currentLogs.map((log, index) => (
                      <TableRow 
                        key={log.id} 
                        className={`hover:bg-slate-50/50 cursor-pointer transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                        onClick={() => handleLogClick(log)}
                      >
                        <TableCell className="font-medium text-slate-900">
                          {log.region || <span className="text-slate-400 italic">-</span>}
                        </TableCell>
                        <TableCell className="text-slate-700">
                          {log.district || <span className="text-slate-400 italic">-</span>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-slate-700">
                        {(() => {
                          try {
                            const date = new Date(log.timestamp);
                            if (isValid(date)) {
                                return format(date, "MMM dd, yyyy HH:mm");
                            } else {
                                return <span className="text-red-500 text-xs">Invalid Date</span>;
                            }
                          } catch (error) {
                              return <span className="text-red-500 text-xs">Invalid Date</span>;
                          }
                        })()}
                      </TableCell>
                        <TableCell className="font-semibold text-slate-900">{log.userName}</TableCell>
                      <TableCell>
                          <Badge variant="outline" className="font-medium text-xs px-2 py-1">
                          {log.userRole.replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                          <Badge className={`${getActionColor(log.action)} font-medium text-xs px-2 py-1 border`}>
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell>
                          <Badge variant="secondary" className="font-medium text-xs px-2 py-1">
                            {log.resourceType || "-"}
                        </Badge>
                      </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="truncate" title={log.description || ""}>
                            {log.description || <span className="text-slate-400 italic">-</span>}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          {log.changes && Object.keys(log.changes).length > 0 ? (
                            <div className="space-y-2">
                              {Object.entries(log.changes).slice(0, 2).map(([field, change]) => (
                                <div key={field} className="text-xs bg-blue-50 p-2 rounded border border-blue-200">
                                  <span className="font-semibold text-blue-800">{field}:</span>
                                  <div className="mt-1 space-y-1">
                                    <div className="text-blue-600">
                                      <span className="font-medium">Old:</span> {JSON.stringify(change.old)}
                                    </div>
                                    <div className="text-blue-700">
                                      <span className="font-medium">New:</span> {JSON.stringify(change.new)}
                                    </div>
                                  </div>
                                </div>
                              ))}
                              {Object.keys(log.changes).length > 2 && (
                                <div className="text-xs text-slate-500 italic">
                                  +{Object.keys(log.changes).length - 2} more changes
                                </div>
                              )}
                            </div>
                          ) : log.oldValues && log.newValues ? (
                            <div className="text-xs bg-green-50 p-2 rounded border border-green-200">
                              <div className="text-green-800 font-semibold mb-1">Before/After Values</div>
                              <div className="space-y-1">
                                <div className="text-green-600">
                                  <span className="font-medium">Before:</span> {JSON.stringify(log.oldValues)}
                                </div>
                                <div className="text-green-700">
                                  <span className="font-medium">After:</span> {JSON.stringify(log.newValues)}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic text-xs">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleLogClick(log)}
                            className="flex items-center space-x-2 text-blue-600 border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Eye className="h-4 w-4" />
                            <span>View Details</span>
                          </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>

            {/* Pagination Controls */}
            <div className="border-t border-slate-200 bg-slate-50/50 p-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Label htmlFor="itemsPerPage" className="text-sm font-medium text-slate-700">Items per page:</Label>
              <Select
                value={itemsPerPage.toString()}
                onValueChange={handleItemsPerPageChange}
              >
                    <SelectTrigger id="itemsPerPage" className="w-20 border-slate-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
                  <span className="text-sm text-slate-600">
                    Showing {startIndex + 1}-{endIndex} of {totalLogs.toLocaleString()} logs
                  </span>
            </div>
                
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1 || isPageChanging}
                    className="w-9 h-9 p-0 border-slate-300 hover:bg-slate-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }
                      
                      return (
                        <Button
                          key={pageNum}
                          variant={currentPage === pageNum ? "default" : "outline"}
                          size="sm"
                          onClick={() => handlePageChange(pageNum)}
                          disabled={isPageChanging}
                          className="w-9 h-9 p-0 text-xs"
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>
                  
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages || isPageChanging}
                    className="w-9 h-9 p-0 border-slate-300 hover:bg-slate-50"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Log Details Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2">
                <Activity className="h-5 w-5 text-blue-600" />
                <span>Audit Log Details</span>
              </DialogTitle>
              <DialogDescription>
                Comprehensive view of all changes and metadata for this audit log entry
              </DialogDescription>
            </DialogHeader>
            
            {selectedLog && (
              <div className="space-y-6">
                {/* Basic Information */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center space-x-2">
                      <FileText className="h-5 w-5 text-slate-600" />
                      <span>Basic Information</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">Action Type</Label>
                        <Badge className={`${getActionColor(selectedLog.action)} text-sm px-3 py-1`}>
                          {selectedLog.action}
                        </Badge>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">Resource Type</Label>
                        <Badge variant="secondary" className="text-sm px-3 py-1">
                          {selectedLog.resourceType || "N/A"}
                        </Badge>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">Resource ID</Label>
                        <p className="text-sm text-slate-900 font-mono bg-slate-100 px-2 py-1 rounded">
                          {selectedLog.resourceId || "N/A"}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">Description</Label>
                        <p className="text-sm text-slate-900">
                          {selectedLog.description || "No description provided"}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* User Information */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center space-x-2">
                      <User className="h-5 w-5 text-slate-600" />
                      <span>User Information</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">User Name</Label>
                        <p className="text-sm text-slate-900 font-medium">{selectedLog.userName}</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">User Role</Label>
                        <Badge variant="outline" className="text-sm px-3 py-1">
                          {selectedLog.userRole.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">User ID</Label>
                        <p className="text-sm text-slate-900 font-mono bg-slate-100 px-2 py-1 rounded">
                          {selectedLog.userId}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Location Information */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center space-x-2">
                      <MapPin className="h-5 w-5 text-slate-600" />
                      <span>Location Information</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">Region</Label>
                        <p className="text-sm text-slate-900">
                          {selectedLog.region || <span className="text-slate-400 italic">Not specified</span>}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">District/Section</Label>
                        <p className="text-sm text-slate-900">
                          {selectedLog.district || <span className="text-slate-400 italic">Not specified</span>}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Timestamp Information */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center space-x-2">
                      <Clock className="h-5 w-5 text-slate-600" />
                      <span>Timestamp Information</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">Timestamp</Label>
                        <p className="text-sm text-slate-900 font-mono">
                          {(() => {
                            try {
                              const date = new Date(selectedLog.timestamp);
                              if (isValid(date)) {
                                return format(date, "EEEE, MMMM dd, yyyy 'at' HH:mm:ss");
                              } else {
                                return "Invalid Date";
                              }
                            } catch (error) {
                              return "Invalid Date";
                            }
                          })()}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">Relative Time</Label>
                        <p className="text-sm text-slate-900">
                          {(() => {
                            try {
                              const date = new Date(selectedLog.timestamp);
                              const now = new Date();
                              const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
                              
                              if (diffInMinutes < 1) return "Just now";
                              if (diffInMinutes < 60) return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
                              if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} hour${Math.floor(diffInMinutes / 60) > 1 ? 's' : ''} ago`;
                              return `${Math.floor(diffInMinutes / 1440)} day${Math.floor(diffInMinutes / 1440) > 1 ? 's' : ''} ago`;
                            } catch (error) {
                              return "Unknown";
                            }
                          })()}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Changes Information */}
                {selectedLog.changes && Object.keys(selectedLog.changes).length > 0 && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center space-x-2">
                        <Activity className="h-5 w-5 text-blue-600" />
                        <span>Detailed Changes</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-4">
                        {Object.entries(selectedLog.changes).map(([field, change]) => (
                          <div key={field} className="border border-blue-200 rounded-lg p-4 bg-blue-50/50">
                            <div className="flex items-center space-x-2 mb-3">
                              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                              <h4 className="font-semibold text-blue-900 capitalize">{field}</h4>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label className="text-sm font-medium text-blue-700">Previous Value</Label>
                                <div className="bg-white p-3 rounded border border-blue-200">
                                  <pre className="text-sm text-blue-800 whitespace-pre-wrap break-words">
                                    {JSON.stringify(change.old, null, 2)}
                                  </pre>
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label className="text-sm font-medium text-blue-700">New Value</Label>
                                <div className="bg-white p-3 rounded border border-blue-200">
                                  <pre className="text-sm text-blue-800 whitespace-pre-wrap break-words">
                                    {JSON.stringify(change.new, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Before/After Values */}
                {selectedLog.oldValues && selectedLog.newValues && Object.keys(selectedLog.oldValues).length > 0 && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center space-x-2">
                        <Calendar className="h-5 w-5 text-green-600" />
                        <span>Before & After Values</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-sm font-medium text-green-700">Before (Old Values)</Label>
                          <div className="bg-white p-3 rounded border border-green-200 max-h-60 overflow-y-auto">
                            <pre className="text-sm text-green-800 whitespace-pre-wrap break-words">
                              {JSON.stringify(selectedLog.oldValues, null, 2)}
                            </pre>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-medium text-green-700">After (New Values)</Label>
                          <div className="bg-white p-3 rounded border border-green-200 max-h-60 overflow-y-auto">
                            <pre className="text-sm text-green-800 whitespace-pre-wrap break-words">
                              {JSON.stringify(selectedLog.newValues, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Metadata */}
                {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center space-x-2">
                        <Database className="h-5 w-5 text-purple-600" />
                        <span>Additional Metadata</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-white p-3 rounded border border-purple-200 max-h-60 overflow-y-auto">
                        <pre className="text-sm text-purple-800 whitespace-pre-wrap break-words">
                          {JSON.stringify(selectedLog.metadata, null, 2)}
                        </pre>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Raw Data */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center space-x-2">
                      <FileText className="h-5 w-5 text-slate-600" />
                      <span>Raw Log Data</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-slate-100 p-3 rounded border border-slate-200 max-h-60 overflow-y-auto">
                      <pre className="text-xs text-slate-700 whitespace-pre-wrap break-words">
                        {JSON.stringify(selectedLog, null, 2)}
                      </pre>
          </div>
        </CardContent>
      </Card>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
} 