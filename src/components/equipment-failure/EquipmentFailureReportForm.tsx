import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Camera, Upload, X, MapPin } from "lucide-react";

import { toast } from '@/components/ui/sonner';
import { apiRequest } from '@/lib/api';
import { PhotoService } from '@/services/PhotoService';
import { LoggingService } from '@/services/LoggingService';
import { processImageWithMetadata, captureImageWithMetadata } from '@/utils/imageUtils';
import { format } from 'date-fns';

interface EquipmentFailureReport {
  id?: string;
  date: string;
  region: string;
  district: string;
  materialEquipmentName: string;
  typeOfMaterialEquipment: string;
  locationOfMaterialEquipment: string;
  ghanaPostGPS: string;
  nameOfManufacturer: string;
  serialNumber: string;
  manufacturingDate: string;
  countryOfOrigin: string;
  dateOfInstallation: string;
  dateOfCommission: string;
  descriptionOfMaterialEquipment: string;
  causeOfFailure: string;
  frequencyOfRepairs: string;
  historyOfRepairs: string;
  initialObservations: string;
  immediateActionsTaken: string;
  severityOfFault: string;
  preparedBy: string;
  contact: string;
  photo?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

interface EquipmentFailureReportFormProps {
  report?: EquipmentFailureReport;
  regions?: any[];
  districts?: any[];
  user?: any;
  onSave: (report: EquipmentFailureReport) => void;
  onCancel: () => void;
  isEditing?: boolean;
}

export function EquipmentFailureReportForm({
  report,
  regions = [],
  districts = [],
  user,
  onSave,
  onCancel,
  isEditing = false
}: EquipmentFailureReportFormProps) {
  
  // Form state
  const [formData, setFormData] = useState<EquipmentFailureReport>({
    date: new Date().toISOString().split('T')[0],
    region: '',
    district: '',
    materialEquipmentName: '',
    typeOfMaterialEquipment: '',
    locationOfMaterialEquipment: '',
    ghanaPostGPS: '',
    nameOfManufacturer: '',
    serialNumber: '',
    manufacturingDate: '',
    countryOfOrigin: '',
    dateOfInstallation: '',
    dateOfCommission: '',
    descriptionOfMaterialEquipment: '',
    causeOfFailure: '',
    frequencyOfRepairs: '',
    historyOfRepairs: '',
    initialObservations: '',
    immediateActionsTaken: '',
    severityOfFault: '',
    preparedBy: user?.name || '',
    contact: user?.email || ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);


  // Photo capture state
  const [isCapturing, setIsCapturing] = useState(false);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | undefined>(undefined);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Equipment types
  const equipmentTypes = [
    'Transformer',
    'Switchgear',
    'Circuit Breaker',
    'Relay',
    'Cable',
    'Insulator',
    'Pole',
    'Meter',
    'Fuse',
    'Arrester',
    'Other'
  ];

  // Photo capture functions - using exact same approach as overheadline
  const startCamera = async () => {
    try {
      console.log('Starting camera...');
      const constraints = {
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };
      
      console.log('Requesting camera with constraints:', constraints);
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log('Camera stream obtained:', stream);
      
      streamRef.current = stream;
      setCameraStream(stream);
      setIsCapturing(true);
    } catch (err) {
      console.error('Error accessing camera:', err);
      toast.error('Failed to access camera. Please check your camera permissions.');
    }
  };

  const stopCamera = () => {
    console.log('Stopping camera...');
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        console.log('Stopping track:', track.kind);
        track.stop();
      });
      streamRef.current = null;
    }
    setCameraStream(null);
    setIsVideoReady(false);
    setIsCapturing(false);
    console.log('Camera stopped');
  };

  const captureImage = async () => {
    if (videoRef.current) {
      try {
        // Capture the image immediately
        const baseImage = captureImageWithMetadata(
          videoRef.current,
          formData.ghanaPostGPS || 'No GPS',
          gpsAccuracy
        );
        
        // Add the image to captured images
        setCapturedImages(prev => [...prev, baseImage]);
        
        stopCamera();
        toast.success('Photo captured successfully!');

        // Get fresh GPS location in the background and update the image
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              const { latitude, longitude, accuracy } = position.coords;
              setGpsAccuracy(accuracy);
              
              // Update the last captured image with fresh GPS
              processImageWithMetadata(
                baseImage,
                `${latitude}, ${longitude}`,
                accuracy
              ).then(updatedImage => {
                setCapturedImages(prev => 
                  prev.map((img, index) => 
                    index === prev.length - 1 ? updatedImage : img
                  )
                );
              });
            },
            (error) => {
              console.error('Error getting GPS for image:', error);
            },
            {
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 0
            }
          );
        }
        
      } catch (error) {
        console.error('Error capturing image:', error);
        toast.error('Failed to capture image');
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      for (const file of Array.from(files)) {
        const reader = new FileReader();
        reader.onloadend = async () => {
          try {
            // Process image with current GPS
            const baseImage = await processImageWithMetadata(
              reader.result as string,
              formData.ghanaPostGPS || 'No GPS',
              gpsAccuracy
            );
            
            // Add image to captured images
            setCapturedImages(prev => [...prev, baseImage]);
            
            toast.success('Image uploaded successfully!');
          } catch (error) {
            console.error('Error processing uploaded image:', error);
            toast.error('Failed to process uploaded image');
          }
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const removeImage = (index: number) => {
    setCapturedImages(prev => prev.filter((_, i) => i !== index));
  };

  const renderCameraView = useMemo(() => {
    if (!isCapturing) return null;

    return (
      <div className="relative border-2 border-gray-300 rounded-lg p-2">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full max-w-md rounded-lg bg-black"
          style={{ 
            transform: 'scaleX(-1)',
            minHeight: '300px',
            objectFit: 'cover'
          }}
        />
        {isVideoReady && (
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
            <Button
              type="button"
              onClick={captureImage}
              className="bg-white text-black hover:bg-gray-100"
            >
              Capture
            </Button>
            <Button
              type="button"
              onClick={stopCamera}
              variant="destructive"
            >
              Cancel
            </Button>
          </div>
        )}
      </div>
    );
  }, [isCapturing, isVideoReady]);

  // Severity levels
  const severityLevels = [
    'Low',
    'Medium',
    'High',
    'Critical'
  ];

  // Frequency options
  const frequencyOptions = [
    'First time',
    '2-3 times',
    '4-5 times',
    'More than 5 times',
    'Unknown'
  ];

  // Initialize form with existing data or user defaults
  useEffect(() => {
         if (report) {
       setFormData(report);
      
      // Initialize captured images if editing existing report with photos
      if (report.photo) {
        const photoUrls = report.photo.split(',').filter(url => url.trim());
        setCapturedImages(photoUrls);
      }
    } else if (user) {
      // Set user's region and district for new reports
      if (user.role === 'district_engineer' || user.role === 'district_manager' || user.role === 'technician') {
        setFormData(prev => ({
          ...prev,
          region: user.region || '',
          district: user.district || ''
        }));
      } else if (user.role === 'regional_engineer' || user.role === 'regional_general_manager') {
        setFormData(prev => ({
          ...prev,
          region: user.region || ''
        }));
      }
    }
  }, [report, user]);

  // Debug: Log regions and districts in form
  useEffect(() => {
    console.log('Form - Regions loaded:', regions);
    console.log('Form - Districts loaded:', districts);
    console.log('Form - Current form data:', formData);
    console.log('Form - User info:', user);
  }, [regions, districts, formData, user]);



  // Set video ready when camera stream changes - using exact same approach as overheadline
  useEffect(() => {
    if (cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.onloadedmetadata = () => {
        setIsVideoReady(true);
      };
    }
  }, [cameraStream]);

  // Cleanup camera when component unmounts
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  const handleInputChange = (field: keyof EquipmentFailureReport, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.materialEquipmentName || !formData.typeOfMaterialEquipment || !formData.locationOfMaterialEquipment) {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);

    try {
      // Upload photos first if any were captured
      let uploadedPhotoUrls: string[] = [];
      
      if (capturedImages.length > 0) {
        setIsUploadingPhotos(true);
        toast.info('Uploading photos...');
        const photoService = PhotoService.getInstance();
        
        for (let i = 0; i < capturedImages.length; i++) {
          const image = capturedImages[i];
          try {
            const uploadResult = await photoService.uploadPhoto(
              image,
              report?.id || `temp-${Date.now()}`,
              'equipment_failure'
            );
            
            if (uploadResult.success && uploadResult.url) {
              uploadedPhotoUrls.push(uploadResult.url);
              console.log(`✅ Photo ${i + 1} uploaded: ${uploadResult.url}`);
            } else {
              console.error(`❌ Failed to upload photo ${i + 1}:`, uploadResult.error);
              toast.error(`Failed to upload photo ${i + 1}. Continuing with other photos.`);
            }
          } catch (error) {
            console.error(`❌ Error uploading photo ${i + 1}:`, error);
            toast.error(`Failed to upload photo ${i + 1}. Continuing with other photos.`);
          }
        }
        setIsUploadingPhotos(false);
      }

      // Combine existing photos with newly uploaded ones
      let finalPhotoUrls: string[] = [];
      
      // Add existing photos that weren't removed (when editing)
      if (report?.photo && isEditing) {
        const existingPhotos = report.photo.split(',').filter(url => url.trim());
        // Only keep existing photos that are still in capturedImages (not removed by user)
        const keptExistingPhotos = existingPhotos.filter(photoUrl => 
          capturedImages.some(img => img === photoUrl)
        );
        finalPhotoUrls.push(...keptExistingPhotos);
      }
      
      // Add newly uploaded photos
      finalPhotoUrls.push(...uploadedPhotoUrls);
      
      const reportData = {
        ...formData,
        photo: finalPhotoUrls.length > 0 ? finalPhotoUrls.join(',') : undefined,
        createdBy: user?.id,
        updatedBy: user?.id,
        createdAt: report?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (isEditing && report?.id) {
        // Update existing report
        try {
          // Log the edit action before updating
          await LoggingService.getInstance().logEditAction(
            user?.id || 'unknown',
            user?.name || 'unknown',
            user?.role || 'unknown',
            'equipment_failure_report',
            report.id,
            report, // old values
            reportData, // new values
            `Updated equipment failure report: ${report.materialEquipmentName}`,
            report.region,
            report.district
          );

          const response = await apiRequest(`/api/equipment-failure-reports/${report.id}`, {
            method: 'PUT',
            body: JSON.stringify(reportData)
          });
          
          toast.success('Equipment failure report updated successfully');
          onSave(reportData);
        } catch (error) {
          console.error('Error updating report:', error);
          toast.error(error.message || 'Failed to update report');
        }
      } else {
        // Create new report
        try {
          const response = await apiRequest('/api/equipment-failure-reports', {
            method: 'POST',
            body: JSON.stringify(reportData)
          });
          
          // Log the create action
          await LoggingService.getInstance().logAction(
            user?.id || 'unknown',
            user?.name || 'unknown',
            user?.role || 'unknown',
            'create',
            'equipment_failure_report',
            response?.id || 'unknown',
            `Created new equipment failure report: ${reportData.materialEquipmentName}`,
            reportData.region,
            reportData.district
          );
          
          toast.success('Equipment failure report submitted successfully');
          onSave(reportData);
        } catch (error) {
          console.error('Error creating report:', error);
          toast.error(error.message || 'Failed to submit report');
        }
      }
    } catch (error) {
      console.error('Error saving report:', error);
      toast.error('Failed to save report. Please try again.');
    } finally {
      setIsSubmitting(false);
      setIsUploadingPhotos(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Information */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <div className="space-y-2">
           <Label htmlFor="date">Date *</Label>
           <Input
             id="date"
             type="date"
             value={formData.date || new Date().toISOString().split('T')[0]}
             onChange={(e) => handleInputChange('date', e.target.value)}
             required
           />
         </div>

        <div className="space-y-2">
          <Label htmlFor="region">Region *</Label>
          <Select
            value={formData.region}
            onValueChange={(value) => handleInputChange('region', value)}
            disabled={user?.role === 'district_engineer' || user?.role === 'district_manager' || user?.role === 'technician'}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select region" />
            </SelectTrigger>
            <SelectContent>
              {regions?.map((region) => (
                <SelectItem key={region.id} value={region.name}>
                  {region.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="district">District *</Label>
          <Select
            value={formData.district}
            onValueChange={(value) => handleInputChange('district', value)}
            disabled={user?.role === 'district_engineer' || user?.role === 'district_manager' || user?.role === 'technician'}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select district" />
            </SelectTrigger>
            <SelectContent>
              {districts?.filter(d => {
                if (!formData.region) return true;
                const region = regions?.find(r => r.name === formData.region);
                return region && d.regionId === region.id;
              }).map((district) => (
                <SelectItem key={district.id} value={district.name}>
                  {district.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Equipment Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="materialEquipmentName">Material/Equipment Name *</Label>
          <Input
            id="materialEquipmentName"
            value={formData.materialEquipmentName}
            onChange={(e) => handleInputChange('materialEquipmentName', e.target.value)}
            placeholder="Enter material or equipment name"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="typeOfMaterialEquipment">Type of Material/Equipment *</Label>
          <Select
            value={formData.typeOfMaterialEquipment}
            onValueChange={(value) => handleInputChange('typeOfMaterialEquipment', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select equipment type" />
            </SelectTrigger>
            <SelectContent>
              {equipmentTypes.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Location Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="locationOfMaterialEquipment">Location of Material/Equipment *</Label>
          <Input
            id="locationOfMaterialEquipment"
            value={formData.locationOfMaterialEquipment}
            onChange={(e) => handleInputChange('locationOfMaterialEquipment', e.target.value)}
            placeholder="Enter location details"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ghanaPostGPS">Ghana Post GPS</Label>
          <div className="flex gap-2">
            <Input
              id="ghanaPostGPS"
              value={formData.ghanaPostGPS}
              onChange={(e) => handleInputChange('ghanaPostGPS', e.target.value)}
              placeholder="Enter GPS coordinates"
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (navigator.geolocation) {
                  setIsGettingLocation(true);
                  navigator.geolocation.getCurrentPosition(
                    (position) => {
                      const { latitude, longitude, accuracy } = position.coords;
                      setFormData(prev => ({
                        ...prev,
                        ghanaPostGPS: `${latitude}, ${longitude}`
                      }));
                      setGpsAccuracy(accuracy);
                      setIsGettingLocation(false);
                      toast.success(`Location obtained! Accuracy: ±${accuracy.toFixed(1)} meters`);
                    },
                    (error) => {
                      setIsGettingLocation(false);
                      toast.error('Could not get your location. Please enter coordinates manually.');
                    },
                    {
                      enableHighAccuracy: true,
                      timeout: 10000,
                      maximumAge: 0
                    }
                  );
                } else {
                  toast.error('Geolocation is not supported by your browser');
                }
              }}
              disabled={isGettingLocation}
              className="whitespace-nowrap"
            >
              <MapPin className="mr-2 h-4 w-4" />
              {isGettingLocation ? 'Getting...' : 'Get Location'}
            </Button>
          </div>
        </div>
      </div>

      {/* Manufacturer Information */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="nameOfManufacturer">Name of Manufacturer</Label>
          <Input
            id="nameOfManufacturer"
            value={formData.nameOfManufacturer}
            onChange={(e) => handleInputChange('nameOfManufacturer', e.target.value)}
            placeholder="Enter manufacturer name"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="serialNumber">Serial Number</Label>
          <Input
            id="serialNumber"
            value={formData.serialNumber}
            onChange={(e) => handleInputChange('serialNumber', e.target.value)}
            placeholder="Enter serial number"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="countryOfOrigin">Country of Origin</Label>
          <Input
            id="countryOfOrigin"
            value={formData.countryOfOrigin}
            onChange={(e) => handleInputChange('countryOfOrigin', e.target.value)}
            placeholder="Enter country of origin"
          />
        </div>
      </div>

      {/* Dates */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <div className="space-y-2">
           <Label htmlFor="manufacturingDate">Manufacturing Date</Label>
           <Input
             id="manufacturingDate"
             type="date"
             value={formData.manufacturingDate || ''}
             onChange={(e) => handleInputChange('manufacturingDate', e.target.value)}
           />
         </div>

                 <div className="space-y-2">
           <Label htmlFor="dateOfInstallation">Date of Installation</Label>
           <Input
             id="dateOfInstallation"
             type="date"
             value={formData.dateOfInstallation || ''}
             onChange={(e) => handleInputChange('dateOfInstallation', e.target.value)}
           />
         </div>

                 <div className="space-y-2">
           <Label htmlFor="dateOfCommission">Date of Commission</Label>
           <Input
             id="dateOfCommission"
             type="date"
             value={formData.dateOfCommission || ''}
             onChange={(e) => handleInputChange('dateOfCommission', e.target.value)}
           />
         </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="descriptionOfMaterialEquipment">Description of Material/Equipment</Label>
        <Textarea
          id="descriptionOfMaterialEquipment"
          value={formData.descriptionOfMaterialEquipment}
          onChange={(e) => handleInputChange('descriptionOfMaterialEquipment', e.target.value)}
          placeholder="Provide detailed description of the material or equipment"
          rows={3}
        />
      </div>

      {/* Failure Information */}
      <div className="space-y-2">
        <Label htmlFor="causeOfFailure">Cause of Failure of Material/Equipment</Label>
        <Textarea
          id="causeOfFailure"
          value={formData.causeOfFailure}
          onChange={(e) => handleInputChange('causeOfFailure', e.target.value)}
          placeholder="Describe the cause of failure"
          rows={3}
        />
      </div>

      {/* Repair History */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="frequencyOfRepairs">Frequency of Repairs (In House)</Label>
          <Select
            value={formData.frequencyOfRepairs}
            onValueChange={(value) => handleInputChange('frequencyOfRepairs', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select frequency" />
            </SelectTrigger>
            <SelectContent>
              {frequencyOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="severityOfFault">Severity of Fault</Label>
          <Select
            value={formData.severityOfFault}
            onValueChange={(value) => handleInputChange('severityOfFault', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select severity" />
            </SelectTrigger>
            <SelectContent>
              {severityLevels.map((level) => (
                <SelectItem key={level} value={level}>
                  {level}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="historyOfRepairs">History of Repairs Carried Out</Label>
        <Textarea
          id="historyOfRepairs"
          value={formData.historyOfRepairs}
          onChange={(e) => handleInputChange('historyOfRepairs', e.target.value)}
          placeholder="Describe the history of repairs"
          rows={3}
        />
      </div>

      {/* Observations and Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="initialObservations">Initial Observations After Equipment Failure</Label>
          <Textarea
            id="initialObservations"
            value={formData.initialObservations}
            onChange={(e) => handleInputChange('initialObservations', e.target.value)}
            placeholder="Describe initial observations"
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="immediateActionsTaken">Immediate Actions Taken</Label>
          <Textarea
            id="immediateActionsTaken"
            value={formData.immediateActionsTaken}
            onChange={(e) => handleInputChange('immediateActionsTaken', e.target.value)}
            placeholder="Describe immediate actions taken"
            rows={3}
          />
        </div>
      </div>

      {/* Contact Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="preparedBy">Prepared By *</Label>
          <Input
            id="preparedBy"
            value={formData.preparedBy}
            onChange={(e) => handleInputChange('preparedBy', e.target.value)}
            placeholder="Enter your name"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="contact">Contact *</Label>
          <Input
            id="contact"
            value={formData.contact}
            onChange={(e) => handleInputChange('contact', e.target.value)}
            placeholder="Enter contact information"
            required
          />
        </div>
      </div>

      {/* Existing Photos (when editing) */}
      {isEditing && report?.photo && (
        <Card>
          <CardHeader>
            <CardTitle>Existing Photos</CardTitle>
            <CardDescription>
              Photos already attached to this report. You can remove them if needed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {report.photo.split(',').filter(url => url.trim()).map((photoUrl, index) => (
                <div key={`existing-${index}`} className="relative group">
                                     <img
                     src={PhotoService.getInstance().convertToProxyUrl(photoUrl)}
                     alt={`Existing photo ${index + 1}`}
                     className="w-full h-32 object-cover rounded-lg border-2 border-blue-200"
                   />
                  <div className="absolute inset-0 bg-blue-500 bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 rounded-lg flex items-center justify-center">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                                             onClick={() => window.open(PhotoService.getInstance().convertToProxyUrl(photoUrl), '_blank')}
                    >
                      View Full Size
                    </Button>
                  </div>
                  <div className="absolute top-2 right-2 flex gap-1">
                    <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                      Existing
                    </Badge>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => {
                        // Remove this existing photo from capturedImages
                        setCapturedImages(prev => 
                          prev.filter(img => img !== photoUrl)
                        );
                      }}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Photo Capture and Upload */}
      <Card>
        <CardHeader>
          <CardTitle>Equipment Photos</CardTitle>
          <CardDescription>
            Capture new photos or upload additional images
            {capturedImages.length > 0 && (
              <span className="ml-2 text-sm font-medium text-blue-600">
                ({capturedImages.length} new photo{capturedImages.length !== 1 ? 's' : ''})
              </span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={startCamera}
              disabled={isCapturing}
              className="w-full sm:w-auto"
            >
              <Camera className="mr-2 h-4 w-4" />
              Take Photo
            </Button>
            <div className="relative w-full sm:w-auto">
              <Input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileUpload}
                className="hidden"
                id="image-upload"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => document.getElementById('image-upload')?.click()}
                className="w-full sm:w-auto"
              >
                <Upload className="mr-2 h-4 w-4" />
                Upload Images
              </Button>
            </div>
            

          </div>

          {renderCameraView}

          {capturedImages.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {capturedImages.map((image, index) => (
                <div key={index} className="relative group">
                  <img
                    src={image}
                    alt={`Equipment photo ${index + 1}`}
                    className="w-full h-32 object-cover rounded-lg"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon"
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => removeImage(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Camera className="h-12 w-12 mx-auto mb-2 text-gray-400" />
              <p>No photos captured yet</p>
              <p className="text-sm">Use the camera or upload buttons above to add photos</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Submit Buttons */}
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || isUploadingPhotos}
          className="px-8"
        >
          {isUploadingPhotos ? 'Uploading Photos...' : 
           isSubmitting ? 'Saving...' : 
           (isEditing ? 'Update Report' : 'Submit Report')}
        </Button>
      </div>
    </form>
  );
}
