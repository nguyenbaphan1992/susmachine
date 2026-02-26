import { useParams } from 'react-router-dom';

export const EquipmentDetail = () => {
    const { id } = useParams<{ id: string }>();

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-4">Chi tiết Thiết bị</h1>
            <p>ID thiết bị: {id}</p>
        </div>
    );
};
