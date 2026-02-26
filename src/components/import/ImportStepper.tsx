import { Check } from 'lucide-react';

interface ImportStepperProps {
    currentStep: number;
}

const steps = [
    'Tải file csv/xlsx',
    'Ánh xạ cột',
    'Kiểm tra dữ liệu',
    'Xác nhận nhập'
];

export const ImportStepper = ({ currentStep }: ImportStepperProps) => {
    return (
        <div className="w-full">
            <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between space-y-4 sm:space-y-0 pb-8 overflow-x-auto no-scrollbar">
                {/* Progress bar line for desktop (absolute positioned behind dots) */}
                <div className="hidden sm:block absolute top-1/2 left-0 w-full h-0.5 bg-slate-200 -z-10 -translate-y-1/2 mx-12 px-6 box-border">
                    <div
                        className="h-full bg-primary-600 transition-all duration-300 ease-in-out"
                        style={{ width: `${((Math.max(1, currentStep) - 1) / (steps.length - 1)) * 100}%` }}
                    />
                </div>

                {steps.map((step, index) => {
                    const isCompleted = currentStep > index + 1;
                    const isCurrent = currentStep === index + 1;

                    return (
                        <div key={step} className="flex relative items-center sm:flex-col sm:justify-center w-full sm:w-1/4 z-10 group min-w-max pr-4 sm:pr-0">
                            {/* Desktop vertical connector to timeline */}
                            <div
                                className={`flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full shrink-0 border-2 transition-all duration-300 bg-white
                ${isCompleted ? 'border-primary-600 bg-primary-50 text-primary-600' :
                                        isCurrent ? 'border-primary-600 text-primary-600 shadow-[0_0_0_4px_rgba(14,165,233,0.1)]' :
                                            'border-slate-300 text-slate-400'}`}
                            >
                                {isCompleted ? <Check className="w-5 h-5" /> : <span className="text-sm font-semibold">{index + 1}</span>}
                            </div>

                            {/* Mobile vertical line */}
                            {index < steps.length - 1 && (
                                <div className="sm:hidden w-0.5 h-10 bg-slate-200 absolute left-4 top-8 -z-10" />
                            )}

                            <div className="ml-4 sm:ml-0 sm:mt-3 flex flex-col sm:items-center">
                                <span className={`text-sm font-medium transition-colors ${isCompleted || isCurrent ? 'text-slate-900' : 'text-slate-500'
                                    }`}>
                                    {step}
                                </span>
                                {/* description optional here */}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
